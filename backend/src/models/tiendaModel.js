import pool from '../db/pool.js';

/**
 * Consultas SQL alineadas 100% a references/bd/estructura.sql.
 */
export const tiendaModel = {
  async checkHealth() {
    const [rows] = await pool.query('SELECT 1 AS ok');
    return rows[0];
  },

  async getEmpleados() {
    const [rows] = await pool.query(
      'SELECT id_empleado, nombre_empleado, puesto FROM empleado ORDER BY id_empleado ASC',
    );
    return rows;
  },

  async getClientes() {
    const [rows] = await pool.query(
      'SELECT id_cliente, nombre_cliente, correo FROM cliente ORDER BY id_cliente ASC',
    );
    return rows;
  },

  async getProveedores() {
    const [rows] = await pool.query(
      'SELECT id_proveedor, nombre_proveedor, correo_proveedor, tel FROM proveedor ORDER BY id_proveedor ASC',
    );
    return rows;
  },

  async getProductosConStock() {
    const [rows] = await pool.query(`
      SELECT
        p.id_producto,
        p.nombre_producto,
        p.categoria,
        p.p_actual,
        COALESCE(SUM(i.stock), 0) AS stock
      FROM producto p
      LEFT JOIN inventario i ON p.id_producto = i.id_producto
      GROUP BY p.id_producto, p.nombre_producto, p.categoria, p.p_actual
      ORDER BY p.id_producto ASC
    `);
    return rows;
  },

  async getInventario(estado = 'all') {
    const conditions = [];
    if (estado === 'critical') {
      conditions.push('i.stock < 10');
    } else if (estado === 'optimal') {
      conditions.push('i.stock >= 10');
    } else if (estado === 'expiring') {
      conditions.push(
        'i.f_caducidad >= CURDATE() AND i.f_caducidad < DATE_ADD(CURDATE(), INTERVAL 8 DAY)',
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(`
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
      ${whereClause}
      ORDER BY i.id_inventario ASC
    `);
    return rows;
  },

  async getVentas() {
    const [rows] = await pool.query(`
      SELECT
        v.id_venta,
        v.fecha_venta,
        v.m_pago,
        v.id_empleado,
        e.nombre_empleado,
        e.puesto,
        v.id_cliente,
        c.nombre_cliente,
        c.correo,
        COALESCE(SUM(dv.cantidad_venta), 0) AS total_piezas,
        COALESCE(SUM(dv.cantidad_venta * dv.p_unitario), 0) AS total
      FROM venta v
      INNER JOIN empleado e ON v.id_empleado = e.id_empleado
      INNER JOIN cliente c ON v.id_cliente = c.id_cliente
      LEFT JOIN d_venta dv ON v.id_venta = dv.id_venta
      GROUP BY
        v.id_venta, v.fecha_venta, v.m_pago,
        v.id_empleado, e.nombre_empleado, e.puesto,
        v.id_cliente, c.nombre_cliente, c.correo
      ORDER BY v.id_venta DESC
    `);
    return rows;
  },

  async getVentaById(idVenta, connection = pool) {
    const [headerRows] = await connection.query(
      `
      SELECT
        v.id_venta,
        v.fecha_venta,
        v.m_pago,
        v.id_empleado,
        e.nombre_empleado,
        e.puesto,
        v.id_cliente,
        c.nombre_cliente,
        c.correo
      FROM venta v
      INNER JOIN empleado e ON v.id_empleado = e.id_empleado
      INNER JOIN cliente c ON v.id_cliente = c.id_cliente
      WHERE v.id_venta = ?
      `,
      [idVenta],
    );

    if (headerRows.length === 0) return null;

    const [detailRows] = await connection.query(
      `
      SELECT
        dv.id_d_venta,
        dv.id_producto,
        p.nombre_producto,
        p.categoria,
        dv.cantidad_venta,
        dv.p_unitario,
        (dv.cantidad_venta * dv.p_unitario) AS subtotal
      FROM d_venta dv
      INNER JOIN producto p ON dv.id_producto = p.id_producto
      WHERE dv.id_venta = ?
      ORDER BY dv.id_d_venta ASC
      `,
      [idVenta],
    );

    const total = detailRows.reduce(
      (acc, item) => acc + Number(item.subtotal),
      0,
    );
    const totalPiezas = detailRows.reduce(
      (acc, item) => acc + Number(item.cantidad_venta),
      0,
    );

    return {
      ...headerRows[0],
      total_piezas: totalPiezas,
      total,
      detalles: detailRows.map((d) => ({
        ...d,
        cantidad_venta: Number(d.cantidad_venta),
        p_unitario: Number(d.p_unitario),
        subtotal: Number(d.subtotal),
      })),
    };
  },

  async createVentaTransaction({
    id_empleado,
    id_cliente,
    cliente_nuevo,
    m_pago,
    items,
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Verificar empleado existente
      const [empRows] = await connection.query(
        'SELECT id_empleado FROM empleado WHERE id_empleado = ?',
        [id_empleado],
      );
      if (empRows.length === 0) {
        const err = new Error('El empleado especificado no existe en la BD.');
        err.statusCode = 400;
        throw err;
      }

      // 2. Resolver cliente (nuevo, existente o por defecto id_cliente = 1)
      let resolvedClientId = id_cliente;

      if (cliente_nuevo?.nombre_cliente && cliente_nuevo?.correo) {
        const [existingClient] = await connection.query(
          'SELECT id_cliente FROM cliente WHERE correo = ?',
          [cliente_nuevo.correo.trim()],
        );
        if (existingClient.length > 0) {
          resolvedClientId = existingClient[0].id_cliente;
        } else {
          const [insertClient] = await connection.query(
            'INSERT INTO cliente (nombre_cliente, correo) VALUES (?, ?)',
            [cliente_nuevo.nombre_cliente.trim(), cliente_nuevo.correo.trim()],
          );
          resolvedClientId = insertClient.insertId;
        }
      } else if (!resolvedClientId) {
        const [defaultRows] = await connection.query(
          'SELECT id_cliente FROM cliente ORDER BY id_cliente ASC LIMIT 1',
        );
        if (defaultRows.length === 0) {
          const err = new Error(
            'No existe un cliente por defecto registrado en la BD.',
          );
          err.statusCode = 400;
          throw err;
        }
        resolvedClientId = defaultRows[0].id_cliente;
      } else {
        const [clientCheck] = await connection.query(
          'SELECT id_cliente FROM cliente WHERE id_cliente = ?',
          [resolvedClientId],
        );
        if (clientCheck.length === 0) {
          const err = new Error('El cliente seleccionado no existe en la BD.');
          err.statusCode = 400;
          throw err;
        }
      }

      // 3. Validar productos, precios reales y stock disponible
      const preparedItems = [];
      for (const item of items) {
        const [prodRows] = await connection.query(
          `
          SELECT
            p.id_producto,
            p.nombre_producto,
            p.p_actual,
            COALESCE(SUM(i.stock), 0) AS total_stock
          FROM producto p
          LEFT JOIN inventario i ON p.id_producto = i.id_producto
          WHERE p.id_producto = ?
          GROUP BY p.id_producto, p.nombre_producto, p.p_actual
          `,
          [item.id_producto],
        );

        if (prodRows.length === 0) {
          const err = new Error(
            `El producto id=${item.id_producto} no existe en la BD.`,
          );
          err.statusCode = 400;
          throw err;
        }

        const prod = prodRows[0];
        const availableStock = Number(prod.total_stock);
        if (availableStock < item.cantidad_venta) {
          const err = new Error(
            `Stock insuficiente para "${prod.nombre_producto}". Disponible: ${availableStock}, solicitado: ${item.cantidad_venta}.`,
          );
          err.statusCode = 400;
          throw err;
        }

        preparedItems.push({
          id_producto: prod.id_producto,
          cantidad_venta: item.cantidad_venta,
          p_unitario: Number((Number(prod.p_actual) * 1.2).toFixed(2)),
        });
      }

      // 4. Insertar encabezado en venta
      const [ventaResult] = await connection.query(
        'INSERT INTO venta (id_empleado, id_cliente, fecha_venta, m_pago) VALUES (?, ?, NOW(), ?)',
        [id_empleado, resolvedClientId, m_pago],
      );
      const idVenta = ventaResult.insertId;

      // 5. Insertar d_venta y descontar stock de inventario aplicando FIFO (f_entrada ASC)
      for (const item of preparedItems) {
        await connection.query(
          'INSERT INTO d_venta (id_venta, id_producto, cantidad_venta, p_unitario) VALUES (?, ?, ?, ?)',
          [idVenta, item.id_producto, item.cantidad_venta, item.p_unitario],
        );

        let remaining = item.cantidad_venta;
        const [lotes] = await connection.query(
          `
          SELECT id_inventario, stock
          FROM inventario
          WHERE id_producto = ? AND stock > 0
          ORDER BY f_entrada ASC, id_inventario ASC
          FOR UPDATE
          `,
          [item.id_producto],
        );

        for (const lote of lotes) {
          if (remaining <= 0) break;
          const currentStock = Number(lote.stock);
          const deduct = Math.min(remaining, currentStock);

          if (deduct >= currentStock) {
            await connection.query(
              'DELETE FROM inventario WHERE id_inventario = ?',
              [lote.id_inventario],
            );
          } else {
            await connection.query(
              'UPDATE inventario SET stock = stock - ? WHERE id_inventario = ?',
              [deduct, lote.id_inventario],
            );
          }

          remaining -= deduct;
        }
      }

      await connection.commit();

      const fullSale = await tiendaModel.getVentaById(idVenta, connection);
      return fullSale;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async getCompras() {
    const [rows] = await pool.query(`
      SELECT
        c.id_compra,
        c.fecha_compra,
        c.id_proveedor,
        pr.nombre_proveedor,
        pr.correo_proveedor,
        pr.tel,
        c.id_empleado,
        e.nombre_empleado,
        e.puesto,
        COALESCE(SUM(dc.cantidad_compra), 0) AS total_piezas,
        COALESCE(SUM(dc.cantidad_compra * dc.costo), 0) AS total
      FROM compra c
      INNER JOIN proveedor pr ON c.id_proveedor = pr.id_proveedor
      INNER JOIN empleado e ON c.id_empleado = e.id_empleado
      LEFT JOIN d_compra dc ON c.id_compra = dc.id_compra
      GROUP BY
        c.id_compra, c.fecha_compra,
        c.id_proveedor, pr.nombre_proveedor, pr.correo_proveedor, pr.tel,
        c.id_empleado, e.nombre_empleado, e.puesto
      ORDER BY c.id_compra DESC
    `);
    return rows;
  },

  async getCompraById(idCompra, connection = pool) {
    const [headerRows] = await connection.query(
      `
      SELECT
        c.id_compra,
        c.fecha_compra,
        c.id_proveedor,
        pr.nombre_proveedor,
        pr.correo_proveedor,
        pr.tel,
        c.id_empleado,
        e.nombre_empleado,
        e.puesto
      FROM compra c
      INNER JOIN proveedor pr ON c.id_proveedor = pr.id_proveedor
      INNER JOIN empleado e ON c.id_empleado = e.id_empleado
      WHERE c.id_compra = ?
      `,
      [idCompra],
    );

    if (headerRows.length === 0) return null;

    const [detailRows] = await connection.query(
      `
      SELECT
        dc.id_d_compra,
        dc.id_producto,
        p.nombre_producto,
        p.categoria,
        dc.cantidad_compra,
        dc.costo,
        (dc.cantidad_compra * dc.costo) AS subtotal
      FROM d_compra dc
      INNER JOIN producto p ON dc.id_producto = p.id_producto
      WHERE dc.id_compra = ?
      ORDER BY dc.id_d_compra ASC
      `,
      [idCompra],
    );

    const total = detailRows.reduce(
      (acc, item) => acc + Number(item.subtotal),
      0,
    );
    const totalPiezas = detailRows.reduce(
      (acc, item) => acc + Number(item.cantidad_compra),
      0,
    );

    return {
      ...headerRows[0],
      total_piezas: totalPiezas,
      total,
      detalles: detailRows.map((d) => ({
        ...d,
        cantidad_compra: Number(d.cantidad_compra),
        costo: Number(d.costo),
        subtotal: Number(d.subtotal),
      })),
    };
  },

  async createCompraTransaction({ id_proveedor, id_empleado, fecha_compra, items }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Verificar proveedor y empleado
      const [provRows] = await connection.query(
        'SELECT id_proveedor FROM proveedor WHERE id_proveedor = ?',
        [id_proveedor],
      );
      if (provRows.length === 0) {
        const err = new Error('El proveedor especificado no existe en la BD.');
        err.statusCode = 400;
        throw err;
      }

      const [empRows] = await connection.query(
        'SELECT id_empleado FROM empleado WHERE id_empleado = ?',
        [id_empleado],
      );
      if (empRows.length === 0) {
        const err = new Error('El empleado especificado no existe en la BD.');
        err.statusCode = 400;
        throw err;
      }

      // 2. Verificar que todos los productos existan
      for (const item of items) {
        const [prodRows] = await connection.query(
          'SELECT id_producto FROM producto WHERE id_producto = ?',
          [item.id_producto],
        );
        if (prodRows.length === 0) {
          const err = new Error(
            `El producto id=${item.id_producto} no existe en la BD.`,
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // 3. Insertar encabezado en compra
      const [compraResult] = await connection.query(
        'INSERT INTO compra (id_proveedor, id_empleado, fecha_compra) VALUES (?, ?, ?)',
        [id_proveedor, id_empleado, fecha_compra],
      );
      const idCompra = compraResult.insertId;

      // 4. Insertar d_compra y crear nuevo lote en inventario
      for (const item of items) {
        await connection.query(
          'INSERT INTO d_compra (id_compra, id_producto, cantidad_compra, costo) VALUES (?, ?, ?, ?)',
          [idCompra, item.id_producto, item.cantidad_compra, item.costo],
        );

        await connection.query(
          'INSERT INTO inventario (id_producto, f_entrada, f_caducidad, stock) VALUES (?, ?, ?, ?)',
          [item.id_producto, fecha_compra, item.f_caducidad, item.cantidad_compra],
        );
      }

      await connection.commit();

      const fullPurchase = await tiendaModel.getCompraById(idCompra, connection);
      return fullPurchase;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async getResumenReportes() {
    // Consulta 1: Cliente que realizó más compras (ventas)
    const [topClienteRows] = await pool.query(`
      SELECT
        c.id_cliente,
        c.nombre_cliente AS nombre,
        c.correo,
        COUNT(*) AS total_compras
      FROM cliente c
      INNER JOIN venta v ON c.id_cliente = v.id_cliente
      GROUP BY c.id_cliente, c.nombre_cliente, c.correo
      ORDER BY total_compras DESC
      LIMIT 1
    `);

    // Consulta 2: Empleado con mayor número de ventas mensuales
    const [topEmpleadoRows] = await pool.query(`
      SELECT
        e.id_empleado,
        e.nombre_empleado AS nombre,
        e.puesto,
        COUNT(*) AS total_ventas
      FROM empleado e
      INNER JOIN venta v ON e.id_empleado = v.id_empleado
      WHERE MONTH(v.fecha_venta) = MONTH(CURRENT_DATE())
        AND YEAR(v.fecha_venta) = YEAR(CURRENT_DATE())
      GROUP BY e.id_empleado, e.nombre_empleado, e.puesto
      ORDER BY total_ventas DESC
      LIMIT 1
    `);

    // Consulta 4: Promedio mensual de unidades vendidas por venta de cada producto
    const [promedioProductosRows] = await pool.query(`
      SELECT
        p.id_producto,
        p.nombre_producto,
        DATE_FORMAT(v.fecha_venta, '%Y-%m') AS mes,
        SUM(dv.cantidad_venta) AS total_unidades_vendidas,
        AVG(dv.cantidad_venta) AS promedio_unidades_vendidas
      FROM d_venta dv
      INNER JOIN venta v ON dv.id_venta = v.id_venta
      INNER JOIN producto p ON dv.id_producto = p.id_producto
      WHERE MONTH(v.fecha_venta) = MONTH(CURRENT_DATE())
        AND YEAR(v.fecha_venta) = YEAR(CURRENT_DATE())
      GROUP BY p.id_producto, p.nombre_producto, DATE_FORMAT(v.fecha_venta, '%Y-%m')
      ORDER BY mes DESC, promedio_unidades_vendidas DESC
    `);

    // Consulta 6: Monto gastado en compras de este mes
    const [gastoMesRows] = await pool.query(`
      SELECT
        DATE_FORMAT(c.fecha_compra, '%m/%Y') AS mes_anio,
        SUM(dc.cantidad_compra * dc.costo) AS total_gastado
      FROM compra c
      INNER JOIN d_compra dc ON c.id_compra = dc.id_compra
      WHERE MONTH(c.fecha_compra) = MONTH(CURRENT_DATE())
        AND YEAR(c.fecha_compra) = YEAR(CURRENT_DATE())
      GROUP BY DATE_FORMAT(c.fecha_compra, '%m/%Y')
    `);

    // Consulta 7: Total gastado por cada proveedor
    const [gastoPorProveedorRows] = await pool.query(`
      SELECT nombre_proveedor, SUM(subtotal) AS total_gastado
      FROM (
        SELECT
          c.id_proveedor,
          c.id_compra,
          pr.nombre_proveedor,
          (dc.cantidad_compra * dc.costo) AS subtotal
        FROM compra c
        INNER JOIN d_compra dc ON c.id_compra = dc.id_compra
        INNER JOIN proveedor pr ON c.id_proveedor = pr.id_proveedor
      ) AS subconsulta
      GROUP BY nombre_proveedor
      ORDER BY total_gastado DESC
    `);

    // Consulta 8: Total gastado histórico en compras
    const [gastoTotalRows] = await pool.query(`
      SELECT SUM(subtotal) AS total_historico
      FROM (
        SELECT
          c.id_compra,
          (dc.cantidad_compra * dc.costo) AS subtotal
        FROM compra c
        INNER JOIN d_compra dc ON c.id_compra = dc.id_compra
      ) AS subconsulta
    `);

    // Consulta 9: Promedio de gasto por compra
    const [promedioCompraRows] = await pool.query(`
      SELECT AVG(total_compra) AS promedio_gasto_compra
      FROM (
        SELECT
          c.id_compra,
          pr.nombre_proveedor,
          SUM(dc.cantidad_compra * dc.costo) AS total_compra
        FROM compra c
        INNER JOIN d_compra dc ON c.id_compra = dc.id_compra
        INNER JOIN proveedor pr ON c.id_proveedor = pr.id_proveedor
        GROUP BY c.id_compra, pr.nombre_proveedor
      ) AS subconsulta
    `);

    return {
      topCliente: topClienteRows[0] || null,
      topEmpleadoMes: topEmpleadoRows[0] || null,
      promedioMensualProductos: promedioProductosRows,
      gastoMesActual: gastoMesRows[0] || null,
      gastoPorProveedor: gastoPorProveedorRows,
      gastoTotalHistorico: Number(gastoTotalRows[0]?.total_historico || 0),
      promedioGastoCompra: Number(promedioCompraRows[0]?.promedio_gasto_compra || 0),
    };
  },

  async getComprasPorProveedorMes({ id_proveedor, mes, anio }) {
    // Consulta 5: Compras realizadas en un mes a un proveedor en específico
    const [rows] = await pool.query(
      `
      SELECT
        c.id_compra,
        pr.nombre_proveedor,
        DATE_FORMAT(c.fecha_compra, '%d/%m/%Y %H:%i') AS fecha,
        p.nombre_producto,
        dc.cantidad_compra,
        dc.costo,
        (dc.cantidad_compra * dc.costo) AS subtotal
      FROM compra c
      INNER JOIN d_compra dc ON c.id_compra = dc.id_compra
      INNER JOIN proveedor pr ON c.id_proveedor = pr.id_proveedor
      INNER JOIN producto p ON dc.id_producto = p.id_producto
      WHERE pr.id_proveedor = ?
        AND MONTH(c.fecha_compra) = ?
        AND YEAR(c.fecha_compra) = ?
      ORDER BY c.fecha_compra DESC, c.id_compra DESC
      `,
      [id_proveedor, mes, anio],
    );
    return rows;
  },

  async getCortesCaja() {
    const [rows] = await pool.query(`
      SELECT
        c.id_corte_caja,
        c.id_empleado,
        e.nombre_empleado,
        c.monto_inicial,
        c.f_inicio,
        c.f_fin,
        COUNT(DISTINCT v.id_venta) AS num_ventas,
        COALESCE(SUM(CASE WHEN v.m_pago = 'Efectivo' THEN dv.cantidad_venta * dv.p_unitario ELSE 0 END), 0) AS total_efectivo,
        COALESCE(SUM(CASE WHEN v.m_pago = 'Tarjeta'  THEN dv.cantidad_venta * dv.p_unitario ELSE 0 END), 0) AS total_tarjeta,
        COALESCE(SUM(dv.cantidad_venta * dv.p_unitario), 0) AS total_ventas
      FROM corte_caja c
      INNER JOIN empleado e ON e.id_empleado = c.id_empleado
      LEFT JOIN venta v
        ON v.id_empleado = c.id_empleado
       AND v.fecha_venta BETWEEN c.f_inicio AND c.f_fin
      LEFT JOIN d_venta dv ON dv.id_venta = v.id_venta
      GROUP BY
        c.id_corte_caja,
        c.id_empleado,
        e.nombre_empleado,
        c.monto_inicial,
        c.f_inicio,
        c.f_fin
      ORDER BY c.f_fin DESC, c.id_corte_caja DESC
    `);
    return rows;
  },

  async getResumenVentasPeriodo({ id_empleado, f_inicio, f_fin }) {
    const [empRows] = await pool.query(
      'SELECT id_empleado, nombre_empleado, puesto FROM empleado WHERE id_empleado = ?',
      [id_empleado],
    );
    if (empRows.length === 0) {
      const err = new Error(`El empleado #${id_empleado} no existe.`);
      err.statusCode = 404;
      throw err;
    }

    const [rows] = await pool.query(
      `
      SELECT
        COUNT(DISTINCT v.id_venta) AS num_ventas,
        COALESCE(SUM(CASE WHEN v.m_pago = 'Efectivo' THEN dv.cantidad_venta * dv.p_unitario ELSE 0 END), 0) AS total_efectivo,
        COALESCE(SUM(CASE WHEN v.m_pago = 'Tarjeta'  THEN dv.cantidad_venta * dv.p_unitario ELSE 0 END), 0) AS total_tarjeta,
        COALESCE(SUM(dv.cantidad_venta * dv.p_unitario), 0) AS total_ventas
      FROM venta v
      LEFT JOIN d_venta dv ON dv.id_venta = v.id_venta
      WHERE v.id_empleado = ?
        AND v.fecha_venta BETWEEN ? AND ?
      `,
      [id_empleado, f_inicio, f_fin],
    );

    const summary = rows[0] || {
      num_ventas: 0,
      total_efectivo: 0,
      total_tarjeta: 0,
      total_ventas: 0,
    };

    return {
      empleado: empRows[0],
      num_ventas: Number(summary.num_ventas || 0),
      total_efectivo: Number(summary.total_efectivo || 0),
      total_tarjeta: Number(summary.total_tarjeta || 0),
      total_ventas: Number(summary.total_ventas || 0),
    };
  },

  async createCorteCaja({ id_empleado, monto_inicial, f_inicio, f_fin }) {
    const [empRows] = await pool.query(
      'SELECT id_empleado, nombre_empleado, puesto FROM empleado WHERE id_empleado = ?',
      [id_empleado],
    );
    if (empRows.length === 0) {
      const err = new Error(`El empleado #${id_empleado} no existe.`);
      err.statusCode = 404;
      throw err;
    }

    const [insertResult] = await pool.query(
      `INSERT INTO corte_caja (id_empleado, monto_inicial, f_inicio, f_fin)
       VALUES (?, ?, ?, ?)`,
      [id_empleado, monto_inicial, f_inicio, f_fin],
    );

    const idCorteCaja = insertResult.insertId;
    const [corteRows] = await pool.query(
      `
      SELECT
        c.id_corte_caja,
        c.id_empleado,
        e.nombre_empleado,
        c.monto_inicial,
        c.f_inicio,
        c.f_fin,
        COUNT(DISTINCT v.id_venta) AS num_ventas,
        COALESCE(SUM(CASE WHEN v.m_pago = 'Efectivo' THEN dv.cantidad_venta * dv.p_unitario ELSE 0 END), 0) AS total_efectivo,
        COALESCE(SUM(CASE WHEN v.m_pago = 'Tarjeta'  THEN dv.cantidad_venta * dv.p_unitario ELSE 0 END), 0) AS total_tarjeta,
        COALESCE(SUM(dv.cantidad_venta * dv.p_unitario), 0) AS total_ventas
      FROM corte_caja c
      INNER JOIN empleado e ON e.id_empleado = c.id_empleado
      LEFT JOIN venta v
        ON v.id_empleado = c.id_empleado
       AND v.fecha_venta BETWEEN c.f_inicio AND c.f_fin
      LEFT JOIN d_venta dv ON dv.id_venta = v.id_venta
      WHERE c.id_corte_caja = ?
      GROUP BY
        c.id_corte_caja,
        c.id_empleado,
        e.nombre_empleado,
        c.monto_inicial,
        c.f_inicio,
        c.f_fin
      `,
      [idCorteCaja],
    );

    return corteRows[0];
  },

  async createEmpleado({ nombre_empleado, puesto }) {
    const [result] = await pool.query(
      'INSERT INTO empleado (nombre_empleado, puesto) VALUES (?, ?)',
      [nombre_empleado, puesto],
    );
    const [rows] = await pool.query(
      'SELECT id_empleado, nombre_empleado, puesto FROM empleado WHERE id_empleado = ?',
      [result.insertId],
    );
    return rows[0];
  },

  async updateEmpleado(idEmpleado, { nombre_empleado, puesto }) {
    const [existing] = await pool.query(
      'SELECT id_empleado FROM empleado WHERE id_empleado = ?',
      [idEmpleado],
    );
    if (existing.length === 0) {
      return null;
    }

    await pool.query(
      'UPDATE empleado SET nombre_empleado = ?, puesto = ? WHERE id_empleado = ?',
      [nombre_empleado, puesto, idEmpleado],
    );
    const [rows] = await pool.query(
      'SELECT id_empleado, nombre_empleado, puesto FROM empleado WHERE id_empleado = ?',
      [idEmpleado],
    );
    return rows[0];
  },

  async deleteInventario(idInventario) {
    const [result] = await pool.query(
      'DELETE FROM inventario WHERE id_inventario = ?',
      [idInventario],
    );
    return result.affectedRows > 0;
  },
};
