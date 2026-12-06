-- 1. Usuario de Almacén (Compras, Inventario y Reportes de Almacén)
CREATE USER IF NOT EXISTS 'usr_almacen'@'localhost' IDENTIFIED BY 'Almacen2026!';
GRANT SELECT ON mi_base_de_datos.empleado TO 'usr_almacen'@'localhost';
GRANT SELECT ON mi_base_de_datos.proveedor TO 'usr_almacen'@'localhost';
GRANT SELECT ON mi_base_de_datos.producto TO 'usr_almacen'@'localhost';
GRANT SELECT ON mi_base_de_datos.vw_productos_proximos_caducar TO 'usr_almacen'@'localhost';
GRANT SELECT ON mi_base_de_datos.vw_productos_stock_bajo TO 'usr_almacen'@'localhost';
GRANT SELECT, INSERT ON mi_base_de_datos.compra TO 'usr_almacen'@'localhost';
GRANT SELECT, INSERT ON mi_base_de_datos.d_compra TO 'usr_almacen'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON mi_base_de_datos.inventario TO 'usr_almacen'@'localhost';
GRANT EXECUTE ON PROCEDURE mi_base_de_datos.sp_registrar_compra TO 'usr_almacen'@'localhost';

-- 2. Usuario de Ventas (Punto de Venta, Clientes, Cortes de Caja y Reportes)
CREATE USER IF NOT EXISTS 'usr_ventas'@'localhost' IDENTIFIED BY 'Ventas2026!';
GRANT SELECT ON mi_base_de_datos.empleado TO 'usr_ventas'@'localhost';
GRANT SELECT ON mi_base_de_datos.producto TO 'usr_ventas'@'localhost';
GRANT SELECT, INSERT ON mi_base_de_datos.cliente TO 'usr_ventas'@'localhost';
GRANT SELECT, INSERT ON mi_base_de_datos.venta TO 'usr_ventas'@'localhost';
GRANT SELECT, INSERT ON mi_base_de_datos.d_venta TO 'usr_ventas'@'localhost';
GRANT SELECT, INSERT ON mi_base_de_datos.corte_caja TO 'usr_ventas'@'localhost';
GRANT SELECT, UPDATE, DELETE ON mi_base_de_datos.inventario TO 'usr_ventas'@'localhost';
GRANT EXECUTE ON PROCEDURE mi_base_de_datos.sp_registrar_venta TO 'usr_ventas'@'localhost';

-- Aplicar privilegios
FLUSH PRIVILEGES;

DROP USER 'usr_almacen'@'localhost';
DROP USER 'usr_ventas'@'localhost';