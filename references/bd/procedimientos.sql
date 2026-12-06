USE mi_base_de_datos;

DELIMITER $$

-- ----------------------------------------------------------------------------
-- 1. Registrar Venta (con resolución de cliente, precio +20% y FIFO vía trigger)
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_registrar_venta $$
CREATE PROCEDURE sp_registrar_venta(
    IN p_id_empleado TINYINT UNSIGNED,
    IN p_id_cliente INT UNSIGNED,
    IN p_cliente_nombre VARCHAR(100),
    IN p_cliente_correo VARCHAR(100),
    IN p_m_pago ENUM('Efectivo', 'Tarjeta'),
    IN p_items_json JSON
)
BEGIN
    DECLARE v_id_cliente INT UNSIGNED DEFAULT NULL;
    DECLARE v_id_venta INT UNSIGNED;
    DECLARE v_idx INT DEFAULT 0;
    DECLARE v_total_items INT DEFAULT 0;
    DECLARE v_id_producto SMALLINT UNSIGNED;
    DECLARE v_cantidad SMALLINT UNSIGNED;
    DECLARE v_p_actual DECIMAL(10, 2);
    DECLARE v_p_unitario DECIMAL(10, 2);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- 1. Validar empleado
    IF NOT EXISTS (SELECT 1 FROM empleado WHERE id_empleado = p_id_empleado) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El empleado especificado no existe en la BD.';
    END IF;

    -- 2. Resolver cliente (nuevo, existente o por defecto)
    IF p_cliente_nombre IS NOT NULL AND TRIM(p_cliente_nombre) <> ''
       AND p_cliente_correo IS NOT NULL AND TRIM(p_cliente_correo) <> '' THEN
        SELECT id_cliente INTO v_id_cliente
        FROM cliente
        WHERE correo = TRIM(p_cliente_correo)
        LIMIT 1;

        IF v_id_cliente IS NULL THEN
            INSERT INTO cliente (nombre_cliente, correo)
            VALUES (TRIM(p_cliente_nombre), TRIM(p_cliente_correo));
            SET v_id_cliente = LAST_INSERT_ID();
        END IF;
    ELSEIF p_id_cliente IS NULL THEN
        SELECT id_cliente INTO v_id_cliente
        FROM cliente
        ORDER BY id_cliente ASC
        LIMIT 1;

        IF v_id_cliente IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'No existe un cliente por defecto registrado en la BD.';
        END IF;
    ELSE
        IF NOT EXISTS (SELECT 1 FROM cliente WHERE id_cliente = p_id_cliente) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'El cliente seleccionado no existe en la BD.';
        END IF;
        SET v_id_cliente = p_id_cliente;
    END IF;

    -- 3. Insertar encabezado de venta
    INSERT INTO venta (id_empleado, id_cliente, fecha_venta, m_pago)
    VALUES (p_id_empleado, v_id_cliente, NOW(), p_m_pago);
    SET v_id_venta = LAST_INSERT_ID();

    -- 4. Insertar detalles (el trigger trg_d_venta_descontar_inventario_fifo descuenta stock FIFO)
    SET v_total_items = COALESCE(JSON_LENGTH(p_items_json), 0);
    IF v_total_items = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La venta debe contener al menos un producto.';
    END IF;

    WHILE v_idx < v_total_items DO
        SET v_id_producto = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_idx, '].id_producto'))) AS UNSIGNED);
        SET v_cantidad = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_idx, '].cantidad_venta'))) AS UNSIGNED);

        SET v_p_actual = NULL;
        SELECT p_actual INTO v_p_actual
        FROM producto
        WHERE id_producto = v_id_producto
        LIMIT 1;

        IF v_p_actual IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Uno de los productos seleccionados no existe en la BD.';
        END IF;

        SET v_p_unitario = ROUND(v_p_actual * 1.20, 2);

        INSERT INTO d_venta (id_venta, id_producto, cantidad_venta, p_unitario)
        VALUES (v_id_venta, v_id_producto, v_cantidad, v_p_unitario);

        SET v_idx = v_idx + 1;
    END WHILE;

    COMMIT;

    SELECT v_id_venta AS id_venta;
END $$

-- ----------------------------------------------------------------------------
-- 2. Registrar Compra (con alta automática de lotes en inventario vía trigger)
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_registrar_compra $$
CREATE PROCEDURE sp_registrar_compra(
    IN p_id_proveedor SMALLINT UNSIGNED,
    IN p_id_empleado TINYINT UNSIGNED,
    IN p_fecha_compra DATETIME,
    IN p_items_json JSON
)
BEGIN
    DECLARE v_id_compra INT UNSIGNED;
    DECLARE v_idx INT DEFAULT 0;
    DECLARE v_total_items INT DEFAULT 0;
    DECLARE v_id_producto SMALLINT UNSIGNED;
    DECLARE v_cantidad SMALLINT UNSIGNED;
    DECLARE v_costo DECIMAL(10, 2);
    DECLARE v_f_caducidad DATETIME;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        SET @f_caducidad_lote = NULL;
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- 1. Validar proveedor y empleado
    IF NOT EXISTS (SELECT 1 FROM proveedor WHERE id_proveedor = p_id_proveedor) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El proveedor especificado no existe en la BD.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM empleado WHERE id_empleado = p_id_empleado) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El empleado especificado no existe en la BD.';
    END IF;

    -- 2. Insertar encabezado de compra
    INSERT INTO compra (id_proveedor, id_empleado, fecha_compra)
    VALUES (p_id_proveedor, p_id_empleado, p_fecha_compra);
    SET v_id_compra = LAST_INSERT_ID();

    -- 3. Insertar detalles (el trigger trg_d_compra_aumentar_inventario crea cada lote)
    SET v_total_items = COALESCE(JSON_LENGTH(p_items_json), 0);
    IF v_total_items = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La compra debe contener al menos un producto.';
    END IF;

    WHILE v_idx < v_total_items DO
        SET v_id_producto = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_idx, '].id_producto'))) AS UNSIGNED);
        SET v_cantidad = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_idx, '].cantidad_compra'))) AS UNSIGNED);
        SET v_costo = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_idx, '].costo'))) AS DECIMAL(10, 2));
        SET v_f_caducidad = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_idx, '].f_caducidad'))) AS DATETIME);

        IF NOT EXISTS (SELECT 1 FROM producto WHERE id_producto = v_id_producto) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Uno de los productos de la compra no existe en la BD.';
        END IF;

        SET @f_caducidad_lote = v_f_caducidad;

        INSERT INTO d_compra (id_compra, id_producto, cantidad_compra, costo)
        VALUES (v_id_compra, v_id_producto, v_cantidad, v_costo);

        SET v_idx = v_idx + 1;
    END WHILE;

    SET @f_caducidad_lote = NULL;

    COMMIT;

    SELECT v_id_compra AS id_compra;
END $$

-- ----------------------------------------------------------------------------
-- 3. Registrar Empleado (con validación en trigger)
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_registrar_empleado $$
CREATE PROCEDURE sp_registrar_empleado(
    IN p_nombre_empleado VARCHAR(100),
    IN p_puesto ENUM('Vendedor', 'Almacen')
)
BEGIN
    DECLARE v_id_empleado TINYINT UNSIGNED;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    INSERT INTO empleado (nombre_empleado, puesto)
    VALUES (p_nombre_empleado, p_puesto);
    SET v_id_empleado = LAST_INSERT_ID();

    COMMIT;

    SELECT id_empleado, nombre_empleado, puesto
    FROM empleado
    WHERE id_empleado = v_id_empleado;
END $$

DELIMITER ;
