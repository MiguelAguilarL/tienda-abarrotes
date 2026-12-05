import { cortesArqueoStore } from '../db/cortesArqueoStore.js';
import { tiendaModel } from '../models/tiendaModel.js';

function formatMysqlDateTime(input) {
  const date = input ? new Date(input) : new Date();
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function resolveDifferenceStatus(diff) {
  if (diff > 0) return 'Sobrante';
  if (diff < 0) return 'Faltante';
  return 'Cuadrado';
}

/**
 * Capa de servicio: validación de reglas de negocio y normalización de datos.
 */
export const tiendaService = {
  async checkHealth() {
    return tiendaModel.checkHealth();
  },

  async listarEmpleados() {
    return tiendaModel.getEmpleados();
  },

  async listarClientes() {
    return tiendaModel.getClientes();
  },

  async listarProveedores() {
    return tiendaModel.getProveedores();
  },

  async listarProductos() {
    const rows = await tiendaModel.getProductosConStock();
    return rows.map((row) => ({
      ...row,
      p_actual: Number(row.p_actual),
      stock: Number(row.stock),
    }));
  },

  async listarInventario(estado = 'all') {
    const validStates = ['all', 'critical', 'optimal', 'expiring'];
    const safeEstado = validStates.includes(estado) ? estado : 'all';
    const rows = await tiendaModel.getInventario(safeEstado);
    return rows.map((row) => ({
      ...row,
      p_actual: Number(row.p_actual),
      stock: Number(row.stock),
    }));
  },

  async listarVentas() {
    const rows = await tiendaModel.getVentas();
    return rows.map((row) => ({
      ...row,
      total_piezas: Number(row.total_piezas),
      total: Number(row.total),
    }));
  },

  async obtenerVentaPorId(idVenta) {
    const id = Number(idVenta);
    if (!Number.isInteger(id) || id <= 0) {
      const err = new Error('ID de venta inválido.');
      err.statusCode = 400;
      throw err;
    }
    const venta = await tiendaModel.getVentaById(id);
    if (!venta) {
      const err = new Error(`No se encontró la venta #${id}.`);
      err.statusCode = 404;
      throw err;
    }
    return venta;
  },

  async registrarVenta(payload) {
    const { id_empleado, id_cliente, cliente_nuevo, m_pago, items } =
      payload || {};

    const empId = Number(id_empleado);
    if (!Number.isInteger(empId) || empId <= 0) {
      const err = new Error('Se requiere un id_empleado válido.');
      err.statusCode = 400;
      throw err;
    }

    if (m_pago !== 'Efectivo' && m_pago !== 'Tarjeta') {
      const err = new Error("Método de pago inválido. Usa 'Efectivo' o 'Tarjeta'.");
      err.statusCode = 400;
      throw err;
    }

    if (!Array.isArray(items) || items.length === 0) {
      const err = new Error('La venta debe incluir al menos un producto.');
      err.statusCode = 400;
      throw err;
    }

    // Regla anti-duplicados en d_venta: no permitir dos veces el mismo id_producto
    const seenProducts = new Set();
    const normalizedItems = items.map((item) => {
      const prodId = Number(item.id_producto);
      const qty = Number(item.cantidad_venta);

      if (!Number.isInteger(prodId) || prodId <= 0) {
        const err = new Error('Producto inválido en el detalle de venta.');
        err.statusCode = 400;
        throw err;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        const err = new Error(
          `La cantidad para el producto ${prodId} debe ser mayor a 0.`,
        );
        err.statusCode = 400;
        throw err;
      }
      if (seenProducts.has(prodId)) {
        const err = new Error(
          `Producto duplicado en d_venta (id_producto=${prodId}). Cada producto solo puede aparecer una vez por venta.`,
        );
        err.statusCode = 400;
        throw err;
      }
      seenProducts.add(prodId);

      return { id_producto: prodId, cantidad_venta: qty };
    });

    if (
      cliente_nuevo &&
      ((cliente_nuevo.nombre_cliente && !cliente_nuevo.correo) ||
        (!cliente_nuevo.nombre_cliente && cliente_nuevo.correo))
    ) {
      const err = new Error(
        'Para registrar un cliente nuevo debes proporcionar nombre y correo, o dejar ambos vacíos para usar el cliente por defecto.',
      );
      err.statusCode = 400;
      throw err;
    }

    return tiendaModel.createVentaTransaction({
      id_empleado: empId,
      id_cliente: id_cliente ? Number(id_cliente) : null,
      cliente_nuevo:
        cliente_nuevo?.nombre_cliente && cliente_nuevo?.correo
          ? cliente_nuevo
          : null,
      m_pago,
      items: normalizedItems,
    });
  },

  async listarCompras() {
    const rows = await tiendaModel.getCompras();
    return rows.map((row) => ({
      ...row,
      total_piezas: Number(row.total_piezas),
      total: Number(row.total),
    }));
  },

  async obtenerCompraPorId(idCompra) {
    const id = Number(idCompra);
    if (!Number.isInteger(id) || id <= 0) {
      const err = new Error('ID de compra inválido.');
      err.statusCode = 400;
      throw err;
    }
    const compra = await tiendaModel.getCompraById(id);
    if (!compra) {
      const err = new Error(`No se encontró la compra #${id}.`);
      err.statusCode = 404;
      throw err;
    }
    return compra;
  },

  async registrarCompra(payload) {
    const { id_proveedor, id_empleado, fecha_compra, items } = payload || {};

    const provId = Number(id_proveedor);
    const empId = Number(id_empleado);

    if (!Number.isInteger(provId) || provId <= 0) {
      const err = new Error('Se requiere un id_proveedor válido.');
      err.statusCode = 400;
      throw err;
    }

    if (!Number.isInteger(empId) || empId <= 0) {
      const err = new Error('Se requiere un id_empleado válido.');
      err.statusCode = 400;
      throw err;
    }

    if (!Array.isArray(items) || items.length === 0) {
      const err = new Error('La compra debe incluir al menos una partida.');
      err.statusCode = 400;
      throw err;
    }

    const normalizedDate = fecha_compra
      ? `${String(fecha_compra).split('T')[0]} 12:00:00`
      : new Date().toISOString().slice(0, 19).replace('T', ' ');

    const today = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const minExpDateStr = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
    const maxExpDate = new Date(today);
    maxExpDate.setFullYear(maxExpDate.getFullYear() + 3);
    const maxExpDateStr = `${maxExpDate.getFullYear()}-${pad2(maxExpDate.getMonth() + 1)}-${pad2(maxExpDate.getDate())}`;

    const normalizedItems = items.map((item) => {
      const prodId = Number(item.id_producto);
      const qty = Number(item.cantidad_compra);
      const cost = Number(item.costo);
      const expDateOnly = item.f_caducidad
        ? String(item.f_caducidad).split('T')[0].trim()
        : '';
      const expDate = expDateOnly ? `${expDateOnly} 23:59:59` : null;

      if (!Number.isInteger(prodId) || prodId <= 0) {
        const err = new Error('Producto inválido en el detalle de compra.');
        err.statusCode = 400;
        throw err;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        const err = new Error(
          `La cantidad para el producto ${prodId} debe ser mayor a 0.`,
        );
        err.statusCode = 400;
        throw err;
      }
      if (Number.isNaN(cost) || cost <= 0) {
        const err = new Error(
          `El costo unitario para el producto ${prodId} debe ser mayor a 0.`,
        );
        err.statusCode = 400;
        throw err;
      }
      if (!expDate || !/^\d{4}-\d{2}-\d{2}$/.test(expDateOnly)) {
        const err = new Error(
          `Se requiere una fecha de caducidad válida para el producto ${prodId}.`,
        );
        err.statusCode = 400;
        throw err;
      }
      if (expDateOnly < minExpDateStr || expDateOnly > maxExpDateStr) {
        const err = new Error(
          `La fecha de caducidad del producto ${prodId} debe estar entre ${minExpDateStr} y ${maxExpDateStr} (máximo 3 años).`,
        );
        err.statusCode = 400;
        throw err;
      }

      return {
        id_producto: prodId,
        cantidad_compra: qty,
        costo: cost,
        f_caducidad: expDate,
      };
    });

    return tiendaModel.createCompraTransaction({
      id_proveedor: provId,
      id_empleado: empId,
      fecha_compra: normalizedDate,
      items: normalizedItems,
    });
  },

  async obtenerResumenReportes() {
    const data = await tiendaModel.getResumenReportes();
    return {
      topCliente: data.topCliente
        ? {
            ...data.topCliente,
            total_compras: Number(data.topCliente.total_compras),
          }
        : null,
      topEmpleadoMes: data.topEmpleadoMes
        ? {
            ...data.topEmpleadoMes,
            total_ventas: Number(data.topEmpleadoMes.total_ventas),
          }
        : null,
      promedioMensualProductos: data.promedioMensualProductos.map((row) => ({
        ...row,
        total_unidades_vendidas: Number(row.total_unidades_vendidas),
        promedio_unidades_vendidas: Number(row.promedio_unidades_vendidas),
      })),
      gastoMesActual: data.gastoMesActual
        ? {
            mes_anio: data.gastoMesActual.mes_anio,
            total_gastado: Number(data.gastoMesActual.total_gastado),
          }
        : null,
      gastoPorProveedor: data.gastoPorProveedor.map((row) => ({
        ...row,
        total_gastado: Number(row.total_gastado),
      })),
      gastoTotalHistorico: Number(data.gastoTotalHistorico),
      promedioGastoCompra: Number(data.promedioGastoCompra),
    };
  },

  async listarComprasPorProveedorMes({ id_proveedor, mes, anio }) {
    const provId = Number(id_proveedor);
    const monthNum = Number(mes);
    const yearNum = Number(anio);

    if (!Number.isInteger(provId) || provId <= 0) {
      const err = new Error('Se requiere un id_proveedor válido.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
      const err = new Error('El mes debe estar entre 1 y 12.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) {
      const err = new Error('El año proporcionado no es válido.');
      err.statusCode = 400;
      throw err;
    }

    const rows = await tiendaModel.getComprasPorProveedorMes({
      id_proveedor: provId,
      mes: monthNum,
      anio: yearNum,
    });

    return rows.map((row) => ({
      ...row,
      cantidad_compra: Number(row.cantidad_compra),
      costo: Number(row.costo),
      subtotal: Number(row.subtotal),
    }));
  },

  async listarCortesCaja() {
    const [rows, arqueos] = await Promise.all([
      tiendaModel.getCortesCaja(),
      cortesArqueoStore.readAll(),
    ]);

    return rows.map((row) => {
      const montoInicial = Number(row.monto_inicial);
      const totalEfectivo = Number(row.total_efectivo);
      const totalTarjeta = Number(row.total_tarjeta);
      const totalVentas = Number(row.total_ventas);
      const arqueo = arqueos[String(row.id_corte_caja)] || null;

      const retirosEfectivo = arqueo ? Number(arqueo.retiros_efectivo) : 0;
      const efectivoEsperado = Number(
        (montoInicial + totalEfectivo - retirosEfectivo).toFixed(2),
      );
      const conteoFisico =
        arqueo && arqueo.conteo_fisico !== undefined
          ? Number(arqueo.conteo_fisico)
          : null;
      const diferencia =
        conteoFisico !== null
          ? Number((conteoFisico - efectivoEsperado).toFixed(2))
          : null;

      return {
        id_corte_caja: row.id_corte_caja,
        id_empleado: row.id_empleado,
        nombre_empleado: row.nombre_empleado,
        monto_inicial: montoInicial,
        f_inicio: row.f_inicio,
        f_fin: row.f_fin,
        num_ventas: Number(row.num_ventas),
        total_efectivo: totalEfectivo,
        total_tarjeta: totalTarjeta,
        total_ventas: totalVentas,
        retiros_efectivo: retirosEfectivo,
        efectivo_esperado: efectivoEsperado,
        conteo_fisico: conteoFisico,
        diferencia,
        estado_diferencia:
          diferencia !== null ? resolveDifferenceStatus(diferencia) : 'Sin arqueo',
        observaciones: arqueo?.observaciones || '',
      };
    });
  },

  async previsualizarCorteCaja({ id_empleado, f_inicio, monto_inicial }) {
    const empId = Number(id_empleado);
    const fondoInicial = Number(monto_inicial ?? 0);

    if (!Number.isInteger(empId) || empId <= 0) {
      const err = new Error('Se requiere un id_empleado válido.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(fondoInicial) || fondoInicial < 0 || fondoInicial > 2000) {
      const err = new Error('El fondo inicial debe estar entre $0.00 y $2,000.00 MXN.');
      err.statusCode = 400;
      throw err;
    }

    const startFormatted = formatMysqlDateTime(f_inicio);
    if (!startFormatted) {
      const err = new Error('La fecha de inicio de turno no es válida.');
      err.statusCode = 400;
      throw err;
    }

    const endFormatted = formatMysqlDateTime(new Date());
    const period = await tiendaModel.getResumenVentasPeriodo({
      id_empleado: empId,
      f_inicio: startFormatted,
      f_fin: endFormatted,
    });

    return {
      id_empleado: period.empleado.id_empleado,
      nombre_empleado: period.empleado.nombre_empleado,
      monto_inicial: Number(fondoInicial.toFixed(2)),
      f_inicio: startFormatted,
      f_fin: endFormatted,
      num_ventas: period.num_ventas,
      total_efectivo: period.total_efectivo,
      total_tarjeta: period.total_tarjeta,
      total_ventas: period.total_ventas,
    };
  },

  async registrarCorteCaja(payload) {
    const {
      id_empleado,
      monto_inicial,
      f_inicio,
      f_fin,
      retiros_efectivo = 0,
      conteo_fisico,
      observaciones = '',
    } = payload || {};

    const empId = Number(id_empleado);
    const fondoInicial = Number(monto_inicial);
    const retiros = Number(retiros_efectivo);
    const conteo =
      conteo_fisico === '' || conteo_fisico === null || conteo_fisico === undefined
        ? NaN
        : Number(conteo_fisico);

    if (!Number.isInteger(empId) || empId <= 0) {
      const err = new Error('Se requiere un id_empleado válido.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(fondoInicial) || fondoInicial < 0 || fondoInicial > 2000) {
      const err = new Error('El fondo inicial debe estar entre $0.00 y $2,000.00 MXN.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(retiros) || retiros < 0) {
      const err = new Error('Los retiros de efectivo deben ser mayores o iguales a 0.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(conteo) || conteo < 0) {
      const err = new Error('Debes ingresar el conteo físico de efectivo (>= 0) para cerrar la caja.');
      err.statusCode = 400;
      throw err;
    }

    const startFormatted = formatMysqlDateTime(f_inicio);
    const endFormatted = formatMysqlDateTime(f_fin || new Date());
    if (!startFormatted || !endFormatted) {
      const err = new Error('Las fechas de inicio y fin del corte no son válidas.');
      err.statusCode = 400;
      throw err;
    }
    if (new Date(startFormatted.replace(' ', 'T')) > new Date(endFormatted.replace(' ', 'T'))) {
      const err = new Error('La fecha de cierre no puede ser anterior a la apertura de turno.');
      err.statusCode = 400;
      throw err;
    }

    const created = await tiendaModel.createCorteCaja({
      id_empleado: empId,
      monto_inicial: Number(fondoInicial.toFixed(2)),
      f_inicio: startFormatted,
      f_fin: endFormatted,
    });

    const totalEfectivo = Number(created.total_efectivo);
    const totalTarjeta = Number(created.total_tarjeta);
    const totalVentas = Number(created.total_ventas);
    const efectivoEsperado = Number(
      (fondoInicial + totalEfectivo - retiros).toFixed(2),
    );
    const diferencia = Number((conteo - efectivoEsperado).toFixed(2));
    const estadoDiferencia = resolveDifferenceStatus(diferencia);

    const arqueoRecord = {
      retiros_efectivo: Number(retiros.toFixed(2)),
      conteo_fisico: Number(conteo.toFixed(2)),
      efectivo_esperado: efectivoEsperado,
      diferencia,
      estado_diferencia: estadoDiferencia,
      observaciones: String(observaciones || '').trim(),
    };

    await cortesArqueoStore.saveByCorteId(created.id_corte_caja, arqueoRecord);

    return {
      id_corte_caja: created.id_corte_caja,
      id_empleado: created.id_empleado,
      nombre_empleado: created.nombre_empleado,
      monto_inicial: Number(created.monto_inicial),
      f_inicio: created.f_inicio,
      f_fin: created.f_fin,
      num_ventas: Number(created.num_ventas),
      total_efectivo: totalEfectivo,
      total_tarjeta: totalTarjeta,
      total_ventas: totalVentas,
      ...arqueoRecord,
    };
  },

  async autenticarAdmin(password) {
    const expected = process.env.ADMIN_PASSWORD || '12345678';
    if (String(password || '') !== expected) {
      const err = new Error('Contraseña de administrador incorrecta.');
      err.statusCode = 401;
      throw err;
    }
    return {
      id_empleado: 0,
      nombre_empleado: 'Dueño del Negocio',
      puesto: 'Admin',
    };
  },

  async crearEmpleado(payload) {
    const nombre = String(payload?.nombre_empleado || '').trim();
    const puesto = payload?.puesto;

    if (nombre.length < 2 || nombre.length > 100) {
      const err = new Error('El nombre del empleado debe tener entre 2 y 100 caracteres.');
      err.statusCode = 400;
      throw err;
    }
    if (!['Vendedor', 'Almacen'].includes(puesto)) {
      const err = new Error("El puesto debe ser 'Vendedor' o 'Almacen'.");
      err.statusCode = 400;
      throw err;
    }

    return tiendaModel.createEmpleado({ nombre_empleado: nombre, puesto });
  },

  async actualizarEmpleado(idEmpleado, payload) {
    const id = Number(idEmpleado);
    const nombre = String(payload?.nombre_empleado || '').trim();
    const puesto = payload?.puesto;

    if (!Number.isInteger(id) || id <= 0) {
      const err = new Error('ID de empleado inválido.');
      err.statusCode = 400;
      throw err;
    }
    if (nombre.length < 2 || nombre.length > 100) {
      const err = new Error('El nombre del empleado debe tener entre 2 y 100 caracteres.');
      err.statusCode = 400;
      throw err;
    }
    if (!['Vendedor', 'Almacen'].includes(puesto)) {
      const err = new Error("El puesto debe ser 'Vendedor' o 'Almacen'.");
      err.statusCode = 400;
      throw err;
    }

    const updated = await tiendaModel.updateEmpleado(id, {
      nombre_empleado: nombre,
      puesto,
    });
    if (!updated) {
      const err = new Error(`No se encontró el empleado #${id}.`);
      err.statusCode = 404;
      throw err;
    }
    return updated;
  },

  async eliminarInventario(idInventario) {
    const id = Number(idInventario);
    if (!Number.isInteger(id) || id <= 0) {
      const err = new Error('ID de lote de inventario inválido.');
      err.statusCode = 400;
      throw err;
    }

    const deleted = await tiendaModel.deleteInventario(id);
    if (!deleted) {
      const err = new Error(`No se encontró el lote de inventario #${id}.`);
      err.statusCode = 404;
      throw err;
    }

    return { id_inventario: id, deleted: true };
  },
};
