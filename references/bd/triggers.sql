USE mi_base_de_datos;

DELIMITER $$

-- ----------------------------------------------------------------------------
-- 1. Trigger: Aumentar inventario al insertar un detalle de compra
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_d_compra_aumentar_inventario $$
CREATE TRIGGER trg_d_compra_aumentar_inventario
AFTER INSERT ON d_compra
FOR EACH ROW
BEGIN
    DECLARE v_fecha_compra DATETIME;
    DECLARE v_caducidad DATETIME;

    SELECT fecha_compra INTO v_fecha_compra
    FROM compra
    WHERE id_compra = NEW.id_compra
    LIMIT 1;

    SET v_caducidad = COALESCE(@f_caducidad_lote, DATE_ADD(v_fecha_compra, INTERVAL 30 DAY));

    INSERT INTO inventario (id_producto, f_entrada, f_caducidad, stock)
    VALUES (NEW.id_producto, v_fecha_compra, v_caducidad, NEW.cantidad_compra);
END $$

-- ----------------------------------------------------------------------------
-- 2. Trigger: Descontar inventario en orden FIFO al insertar un detalle de venta
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_d_venta_descontar_inventario_fifo $$
CREATE TRIGGER trg_d_venta_descontar_inventario_fifo
AFTER INSERT ON d_venta
FOR EACH ROW
BEGIN
    DECLARE v_stock_total INT DEFAULT 0;
    DECLARE v_restante INT DEFAULT 0;
    DECLARE v_id_lote INT UNSIGNED;
    DECLARE v_stock_lote SMALLINT UNSIGNED;
    DECLARE v_done INT DEFAULT 0;

    DECLARE cur_lotes CURSOR FOR
        SELECT id_inventario, stock
        FROM inventario
        WHERE id_producto = NEW.id_producto AND stock > 0
        ORDER BY f_entrada ASC, id_inventario ASC
        FOR UPDATE;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

    SELECT COALESCE(SUM(stock), 0) INTO v_stock_total
    FROM inventario
    WHERE id_producto = NEW.id_producto;

    IF v_stock_total < NEW.cantidad_venta THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Stock insuficiente para completar la venta.';
    END IF;

    SET v_restante = NEW.cantidad_venta;

    OPEN cur_lotes;
    lote_loop: LOOP
        FETCH cur_lotes INTO v_id_lote, v_stock_lote;
        IF v_done = 1 OR v_restante <= 0 THEN
            LEAVE lote_loop;
        END IF;

        IF v_restante >= v_stock_lote THEN
            DELETE FROM inventario WHERE id_inventario = v_id_lote;
            SET v_restante = v_restante - v_stock_lote;
        ELSE
            UPDATE inventario
            SET stock = stock - v_restante
            WHERE id_inventario = v_id_lote;
            SET v_restante = 0;
        END IF;
    END LOOP;
    CLOSE cur_lotes;
END $$

-- ----------------------------------------------------------------------------
-- 3. Trigger: Validar y normalizar nombre al registrar un empleado
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_empleado_validar_insert $$
CREATE TRIGGER trg_empleado_validar_insert
BEFORE INSERT ON empleado
FOR EACH ROW
BEGIN
    SET NEW.nombre_empleado = TRIM(NEW.nombre_empleado);
    IF NEW.nombre_empleado = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El nombre del empleado no puede estar vacío.';
    END IF;
END $$

DELIMITER ;
