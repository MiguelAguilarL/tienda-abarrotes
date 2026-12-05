import { useEffect, useState } from 'react';
import { tiendaApi } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

const MONTHS = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' },
];

/**
 * Pestaña de Estadísticas y Consultas SQL segmentada por rol:
 * - Vendedor: Consultas 1, 2 y 4 (clientes, vendedor líder y promedio de ventas por producto).
 * - Almacen: Consultas 5, 6, 7, 8 y 9 (gastos, promedio por compra y compras por proveedor).
 */
export default function ReportesEstadisticasTab({
  resumen,
  loadingResumen,
  role = 'Vendedor',
}) {
  const isAlmacen = role === 'Almacen';
  const now = new Date();
  const [providers, setProviders] = useState([]);
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [providerPurchases, setProviderPurchases] = useState([]);
  const [loadingProvider, setLoadingProvider] = useState(false);

  useEffect(() => {
    if (!isAlmacen) return;
    let active = true;
    tiendaApi
      .getProveedores()
      .then((data) => {
        if (!active) return;
        setProviders(data);
        if (data.length > 0) {
          setSelectedProviderId(String(data[0].id_proveedor));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAlmacen]);

  useEffect(() => {
    if (!isAlmacen || !selectedProviderId) return;
    let active = true;
    tiendaApi
      .getComprasPorProveedor({
        id_proveedor: selectedProviderId,
        mes: selectedMonth,
        anio: selectedYear,
      })
      .then((data) => {
        if (active) setProviderPurchases(data);
      })
      .catch(() => {
        if (active) setProviderPurchases([]);
      })
      .finally(() => {
        if (active) setLoadingProvider(false);
      });
    return () => {
      active = false;
    };
  }, [isAlmacen, selectedProviderId, selectedMonth, selectedYear]);

  if (loadingResumen) {
    return (
      <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center text-on-surface-variant shadow-sm">
        Ejecutando consultas estadísticas en MySQL...
      </div>
    );
  }

  if (!resumen) return null;

  if (!isAlmacen) {
    return (
      <div className="flex flex-col gap-space-lg">
        {/* Tarjetas KPI de Ventas (Consultas 1 y 2) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
          {/* Consulta 1 */}
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Cliente con más compras
            </span>
            {resumen.topCliente ? (
              <div className="mt-2">
                <div className="font-headline-sm text-headline-sm font-bold text-primary truncate">
                  {resumen.topCliente.nombre}
                </div>
                <div className="font-body-sm text-body-sm text-outline mt-0.5">
                  {resumen.topCliente.total_compras} compras registradas
                </div>
              </div>
            ) : (
              <span className="font-body-sm text-outline mt-2">Sin datos</span>
            )}
          </div>

          {/* Consulta 2 */}
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Empleado líder del mes
            </span>
            {resumen.topEmpleadoMes ? (
              <div className="mt-2">
                <div className="font-headline-sm text-headline-sm font-bold text-secondary truncate">
                  {resumen.topEmpleadoMes.nombre}
                </div>
                <div className="font-body-sm text-body-sm text-outline mt-0.5">
                  {resumen.topEmpleadoMes.total_ventas} ventas este mes
                </div>
              </div>
            ) : (
              <span className="font-body-sm text-outline mt-2">
                Sin ventas este mes
              </span>
            )}
          </div>
        </div>

        {/* Consulta 4: Promedio mensual de unidades vendidas por producto */}
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="px-space-lg py-space-md bg-surface-container-low/50">
            <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">
              Promedio mensual de unidades vendidas por producto
            </h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Desempeño por producto en el mes actual
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider">
                  <th className="py-3 px-space-md">ID</th>
                  <th className="py-3 px-space-md">Producto</th>
                  <th className="py-3 px-space-md text-center">Mes</th>
                  <th className="py-3 px-space-md text-center">Total Uds</th>
                  <th className="py-3 px-space-md text-right">Promedio/Venta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container font-body-md text-body-md">
                {resumen.promedioMensualProductos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-on-surface-variant"
                    >
                      No hay ventas registradas en el mes actual.
                    </td>
                  </tr>
                ) : (
                  resumen.promedioMensualProductos.map((row) => (
                    <tr key={`${row.id_producto}-${row.mes}`}>
                      <td className="py-3 px-space-md font-code-num text-primary font-semibold">
                        #{row.id_producto}
                      </td>
                      <td className="py-3 px-space-md font-semibold">
                        {row.nombre_producto}
                      </td>
                      <td className="py-3 px-space-md text-center font-code-num text-body-sm">
                        {row.mes}
                      </td>
                      <td className="py-3 px-space-md text-center font-code-num">
                        {row.total_unidades_vendidas}
                      </td>
                      <td className="py-3 px-space-md text-right font-code-num font-bold text-secondary">
                        {row.promedio_unidades_vendidas.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-space-lg">
      {/* Tarjetas KPI de Compras (Consultas 6, 8 y 9) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
        {/* Consulta 6 */}
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
          <span className="font-label-md text-label-md text-on-surface-variant">
            Gasto en compras (este mes)
          </span>
          <div className="mt-2">
            <div className="font-headline-md text-headline-md font-bold text-tertiary">
              {formatCurrency(resumen.gastoMesActual?.total_gastado || 0)}
            </div>
            <div className="font-body-sm text-body-sm text-outline mt-0.5">
              Mes: {resumen.gastoMesActual?.mes_anio || 'Actual'}
            </div>
          </div>
        </div>

        {/* Consulta 9 */}
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
          <span className="font-label-md text-label-md text-on-surface-variant">
            Promedio por compra
          </span>
          <div className="mt-2">
            <div className="font-headline-md text-headline-md font-bold text-primary">
              {formatCurrency(resumen.promedioGastoCompra)}
            </div>
            <div className="font-body-sm text-body-sm text-outline mt-0.5">
              Costo promedio por orden registrada
            </div>
          </div>
        </div>

        {/* Consulta 8 */}
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col justify-between">
          <span className="font-label-md text-label-md text-on-surface-variant">
            Gasto total histórico
          </span>
          <div className="mt-2">
            <div className="font-headline-md text-headline-md font-bold text-on-surface">
              {formatCurrency(resumen.gastoTotalHistorico)}
            </div>
            <div className="font-body-sm text-body-sm text-outline mt-0.5">
              Acumulado histórico de compras
            </div>
          </div>
        </div>
      </div>

      {/* Consulta 7: Total gastado por cada proveedor */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        <div className="px-space-lg py-space-md bg-surface-container-low/50">
          <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">
            Total gastado por proveedor
          </h3>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Acumulado histórico de compras por proveedor
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider">
                <th className="py-3 px-space-md">Proveedor</th>
                <th className="py-3 px-space-md text-right">Total Gastado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container font-body-md text-body-md">
              {resumen.gastoPorProveedor.length === 0 ? (
                <tr>
                  <td
                    colSpan={2}
                    className="py-8 text-center text-on-surface-variant"
                  >
                    Sin compras registradas.
                  </td>
                </tr>
              ) : (
                resumen.gastoPorProveedor.map((row) => (
                  <tr key={row.nombre_proveedor}>
                    <td className="py-3 px-space-md font-semibold">
                      {row.nombre_proveedor}
                    </td>
                    <td className="py-3 px-space-md text-right font-code-num font-bold text-on-surface">
                      {formatCurrency(row.total_gastado)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Consulta 5: Compras realizadas en un mes a un proveedor en específico */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        <div className="px-space-lg py-space-md bg-surface-container-low/50 flex flex-col md:flex-row md:items-center justify-between gap-space-md">
          <div>
            <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">
              Detalle de compras por proveedor y mes
            </h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Consulta las partidas compradas a un proveedor en el periodo seleccionado
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-sm">
            <select
              value={selectedProviderId}
              onChange={(e) => {
                setLoadingProvider(true);
                setSelectedProviderId(e.target.value);
              }}
              className="h-10 px-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-md shadow-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
            >
              {providers.map((p) => (
                <option key={p.id_proveedor} value={p.id_proveedor}>
                  {p.nombre_proveedor}
                </option>
              ))}
            </select>

            <select
              value={selectedMonth}
              onChange={(e) => {
                setLoadingProvider(true);
                setSelectedMonth(Number(e.target.value));
              }}
              className="h-10 px-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-md shadow-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <input
              type="number"
              min="2020"
              max="2100"
              value={selectedYear}
              onChange={(e) => {
                setLoadingProvider(true);
                setSelectedYear(Number(e.target.value));
              }}
              className="w-24 h-10 px-3 rounded-lg bg-surface-container-lowest text-on-surface font-code-num shadow-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider">
                <th className="py-3 px-space-md">ID Compra</th>
                <th className="py-3 px-space-md">Fecha</th>
                <th className="py-3 px-space-md">Producto</th>
                <th className="py-3 px-space-md text-center">Cantidad</th>
                <th className="py-3 px-space-md text-right">Costo</th>
                <th className="py-3 px-space-md text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container font-body-md text-body-md">
              {loadingProvider ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-on-surface-variant"
                  >
                    Consultando compras del periodo...
                  </td>
                </tr>
              ) : providerPurchases.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-on-surface-variant"
                  >
                    No hay compras registradas para este proveedor en el mes seleccionado.
                  </td>
                </tr>
              ) : (
                providerPurchases.map((row, idx) => (
                  <tr key={`${row.id_compra}-${row.nombre_producto}-${idx}`}>
                    <td className="py-3 px-space-md font-code-num font-bold text-primary">
                      #{row.id_compra}
                    </td>
                    <td className="py-3 px-space-md font-code-num text-body-sm text-on-surface-variant">
                      {row.fecha}
                    </td>
                    <td className="py-3 px-space-md font-semibold">
                      {row.nombre_producto}
                    </td>
                    <td className="py-3 px-space-md text-center font-code-num">
                      {row.cantidad_compra}
                    </td>
                    <td className="py-3 px-space-md text-right font-code-num">
                      {formatCurrency(row.costo)}
                    </td>
                    <td className="py-3 px-space-md text-right font-code-num font-bold">
                      {formatCurrency(row.subtotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
