USE mi_base_de_datos;

-- 1. Productos próximos a caducar en los próximos 7 días
CREATE OR REPLACE VIEW vw_productos_proximos_caducar AS
SELECT
    i.id_inventario,
    i.id_producto,
    p.nombre_producto,
    p.categoria,
    p.p_actual,
    i.f_entrada,
    i.f_caducidad,
    i.stock
FROM inventario i
INNER JOIN producto p ON i.id_producto = p.id_producto
WHERE i.f_caducidad >= CURDATE()
  AND i.f_caducidad < DATE_ADD(CURDATE(), INTERVAL 8 DAY)
ORDER BY i.f_caducidad ASC, i.id_inventario ASC;

-- 2. Productos con stock bajo (menor o igual a 10 unidades)
CREATE OR REPLACE VIEW vw_productos_stock_bajo AS
SELECT
    i.id_inventario,
    i.id_producto,
    p.nombre_producto,
    p.categoria,
    p.p_actual,
    i.f_entrada,
    i.f_caducidad,
    i.stock
FROM inventario i
INNER JOIN producto p ON i.id_producto = p.id_producto
WHERE i.stock < 10
ORDER BY i.stock ASC, i.id_inventario ASC;
