USE tienda;

-- 1. CLIENTE QUE REALIZO MAS COMPRAS --

SELECT c.nombre_cliente AS nombre, COUNT(*) AS total_compras
FROM cliente c
INNER JOIN ventas v ON c.id_cliente = v.id_cliente
GROUP BY c.nombre_cliente
ORDER BY total_compras DESC
LIMIT 1;

-- 2. CONSULTA DEL EMPLEADO CON MAYOR NUMERO DE VENTAS MENSUALES --

SELECT e.nombre_empleado AS nombre, COUNT(*) AS total_ventas
FROM empleados e
INNER JOIN ventas v ON e.id_empleado = v.id_empleado
WHERE MONTH(v.fecha_venta) = MONTH(CURRENT_DATE())
AND YEAR(v.fecha_venta) = YEAR(CURRENT_DATE())
GROUP BY e.nombre_empleado
ORDER BY total_ventas DESC
LIMIT 1;


-- 3. TICKET DE VENTA --
SELECT 
    v.id_venta,
    v.fecha_venta,
    e.nombre_empleado AS atendido_por,
    c.nombre_cliente AS cliente,
    p.nombre_producto AS producto,
    dv.cantidad_venta,
    dv.p_unitario,
    (dv.cantidad_venta * dv.p_unitario) AS subtotal,
    SUM(dv.cantidad_venta * dv.p_unitario) OVER (PARTITION BY v.id_venta) AS total_ticket
FROM ventas v
JOIN empleados e ON v.id_empleado = e.id_empleado
LEFT JOIN cliente c ON v.id_cliente = c.id_cliente
JOIN d_venta dv ON v.id_venta = dv.id_venta
JOIN producto p ON dv.id_producto = p.id_producto
WHERE v.id_venta = 1;


-- 4. Promedio mensual de unidades vendidas por venta de cada producto --

SELECT
    p.id_producto,
    p.nombre_producto,
    DATE_FORMAT(v.fecha_venta, '%Y-%m') AS mes,
    SUM(dv.cantidad_venta) AS total_unidades_vendidas,
    AVG(dv.cantidad_venta) AS promedio_unidades_vendidas
FROM d_venta dv
INNER JOIN ventas v ON dv.id_venta = v.id_venta
INNER JOIN producto p ON dv.id_producto = p.id_producto
WHERE MONTH(fecha_venta) = MONTH(CURRENT_DATE())
AND YEAR(fecha_venta) = YEAR(CURRENT_DATE())
GROUP BY p.id_producto, p.nombre_producto, DATE_FORMAT(v.fecha_venta, '%Y-%m')
ORDER BY mes DESC, promedio_unidades_vendidas DESC;

-- 5. Compras realizadas en un mes a un proveedor en especifico

SELECT c.id_compra, pr.nombre_proveedor,
       DATE_FORMAT(c.fecha_compra, '%d/%m/%Y %H:%i') AS fecha,
       p.nombre_producto,
       dc.cantidad_compra,
       dc.costo,
       (dc.cantidad_compra * dc.costo) AS subtotal
FROM compras c
INNER JOIN d_compra dc ON c.id_compra = dc.id_compra
INNER JOIN proveedores pr ON c.id_proveedor = pr.id_proveedor
INNER JOIN producto p ON dc.id_producto = p.id_producto
WHERE pr.id_proveedor = 1 AND MONTH(c.fecha_compra) = 11 AND YEAR(fecha_compra) = 2026
ORDER BY c.fecha_compra DESC;

-- 6. MONTO GASTADO EN COMPRAS DE ESTE MES --

SELECT DATE_FORMAT(c.fecha_compra, '%m/%Y') AS mes_año, SUM(dc.cantidad_compra * dc.costo) AS total_gastado
FROM compras c
INNER join d_compra dc ON c.id_compra = dc.id_compra
WHERE MONTH(c.fecha_compra) = MONTH(CURRENT_DATE())
AND YEAR(c.fecha_compra) = year(current_date())
GROUP BY DATE_FORMAT(c.fecha_compra, '%m/%Y');


-- 7. Total gastado por cada proveedor --

SELECT nombre_proveedor, SUM(subtotal) AS total_mensual FROM (
    SELECT c.id_proveedor, c.id_compra, p.nombre_proveedor,(d_compra.cantidad_compra * d_compra.costo) AS subtotal
    FROM compras c
    INNER JOIN d_compra ON c.id_compra = d_compra.id_compra
    INNER JOIN proveedores p ON c.id_proveedor = p.id_proveedor
)
AS subconsulta
GROUP BY nombre_proveedor;


-- 8. Total gastado en compras este mes --
SELECT SUM(subtotal) AS total_mensual FROM (
    SELECT c.id_proveedor, c.id_compra, p.nombre_proveedor,(d_compra.cantidad_compra * d_compra.costo) AS subtotal
    FROM compras c
    INNER JOIN d_compra ON c.id_compra = d_compra.id_compra
    INNER JOIN proveedores p ON c.id_proveedor = p.id_proveedor
)
AS subconsulta;


-- 9. Promedio de gasto por compras. --
SELECT AVG(total_compra) FROM (
    SELECT c.id_compra, p.nombre_proveedor,
           SUM((d_compra.cantidad_compra * d_compra.costo)) AS total_compra
    FROM compras c
    INNER JOIN d_compra ON c.id_compra = d_compra.id_compra
    INNER JOIN proveedores p ON c.id_proveedor = p.id_proveedor
    GROUP BY c.id_compra, p.nombre_proveedor
) AS subconsulta;

-- 10. Ticket de compra (pendiente)

-- 11. Productos proximos a caducar en los proximos 7 dias --

SELECT p.nombre_producto, i.f_entrada, i.f_caducidad FROM producto p
INNER JOIN inventario i
WHERE f_caducidad BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY);
