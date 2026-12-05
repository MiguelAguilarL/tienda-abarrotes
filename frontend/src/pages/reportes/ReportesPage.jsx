import { useCallback, useEffect, useMemo, useState } from 'react';
import CashCutTicketModal from '../../components/common/CashCutTicketModal';
import PurchaseTicketModal from '../../components/common/PurchaseTicketModal';
import SaleTicketModal from '../../components/common/SaleTicketModal';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ReportesEstadisticasTab from '../../components/reportes/ReportesEstadisticasTab';
import { getSessionEmployee, tiendaApi } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

/**
 * Pantalla de Reportes (/reportes):
 * Muestra únicamente las pestañas y métricas correspondientes al rol del empleado activo
 * (Vendedor: Ventas + Estadísticas de Ventas; Almacén: Compras + Estadísticas de Compras).
 */
export default function ReportesPage() {
  const sessionEmp = getSessionEmployee();
  const isAdmin = sessionEmp?.puesto === 'Admin';
  const isAlmacen = sessionEmp?.puesto === 'Almacen';
  const employeeName =
    sessionEmp?.nombre_empleado ||
    (isAdmin ? 'Dueño del Negocio' : isAlmacen ? 'Juan Pérez' : 'Carlos López');
  const employeeRole = isAdmin
    ? 'Dueño / Administrador'
    : isAlmacen
      ? 'Encargado de Almacén'
      : sessionEmp?.puesto || 'Vendedor';

  const [activeTab, setActiveTab] = useState(() =>
    isAlmacen ? 'compras' : 'ventas',
  ); // Vendedor: 'ventas' | 'cortes' | 'estadisticas' — Almacén: 'compras' | 'estadisticas' — Admin: todas
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [cashCuts, setCashCuts] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedSaleTicket, setSelectedSaleTicket] = useState(null);
  const [selectedPurchaseTicket, setSelectedPurchaseTicket] = useState(null);
  const [selectedCashCut, setSelectedCashCut] = useState(null);
  const [loadingTicket, setLoadingTicket] = useState(false);

  const fetchReportData = useCallback(() => {
    if (isAdmin) {
      return Promise.all([
        tiendaApi.getVentas(),
        tiendaApi.getCompras(),
        tiendaApi.getReportesResumen(),
        tiendaApi.getCortesCaja(),
      ]);
    }
    if (isAlmacen) {
      return Promise.all([
        Promise.resolve([]),
        tiendaApi.getCompras(),
        tiendaApi.getReportesResumen(),
        Promise.resolve([]),
      ]);
    }
    return Promise.all([
      tiendaApi.getVentas(),
      Promise.resolve([]),
      tiendaApi.getReportesResumen(),
      tiendaApi.getCortesCaja(),
    ]);
  }, [isAdmin, isAlmacen]);

  const loadAll = () => {
    setLoading(true);
    setError(null);
    fetchReportData()
      .then(([salesData, purchasesData, resumenData, cortesData]) => {
        setSales(salesData);
        setPurchases(purchasesData);
        setResumen(resumenData);
        setCashCuts(cortesData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    fetchReportData()
      .then(([salesData, purchasesData, resumenData, cortesData]) => {
        if (!active) return;
        setSales(salesData);
        setPurchases(purchasesData);
        setResumen(resumenData);
        setCashCuts(cortesData);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReportData]);

  const salesSummary = useMemo(() => {
    const totalRevenue = sales.reduce((acc, s) => acc + s.total, 0);
    const cashCount = sales.filter((s) => s.m_pago === 'Efectivo').length;
    const cardCount = sales.filter((s) => s.m_pago === 'Tarjeta').length;
    return { totalRevenue, cashCount, cardCount };
  }, [sales]);

  const purchasesSummary = useMemo(() => {
    const totalSpent = purchases.reduce((acc, c) => acc + c.total, 0);
    const totalUnits = purchases.reduce((acc, c) => acc + c.total_piezas, 0);
    return { totalSpent, totalUnits };
  }, [purchases]);

  const handleSaleRowClick = async (idVenta) => {
    setLoadingTicket(true);
    try {
      const detail = await tiendaApi.getVentaById(idVenta);
      setSelectedSaleTicket(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingTicket(false);
    }
  };

  const handlePurchaseRowClick = async (idCompra) => {
    setLoadingTicket(true);
    try {
      const detail = await tiendaApi.getCompraById(idCompra);
      setSelectedPurchaseTicket(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingTicket(false);
    }
  };

  const currentBreadcrumb =
    activeTab === 'estadisticas'
      ? isAdmin
        ? 'Estadísticas Globales'
        : isAlmacen
          ? 'Estadísticas de Compras'
          : 'Estadísticas de Ventas'
      : activeTab === 'cortes'
        ? 'Cortes de Caja'
        : activeTab === 'compras'
          ? 'Historial de Compras'
          : 'Historial de Ventas';

  const currentTitle =
    activeTab === 'estadisticas'
      ? isAdmin
        ? 'Estadísticas Globales del Negocio'
        : isAlmacen
          ? 'Estadísticas de Almacén y Compras'
          : 'Estadísticas de Ventas'
      : activeTab === 'cortes'
        ? 'Historial de Cortes de Caja'
        : activeTab === 'compras'
          ? 'Compras Realizadas'
          : 'Ventas Realizadas';

  const currentSubtitle =
    activeTab === 'estadisticas'
      ? isAdmin
        ? 'Indicadores completos de ventas, clientes, compras e inversión por proveedor.'
        : isAlmacen
          ? 'Indicadores clave de compras, inversión y desempeño por proveedor.'
          : 'Indicadores clave de clientes, vendedores y productos vendidos.'
      : activeTab === 'cortes'
        ? 'Resumen de cierres de caja: Fondo Inicial + Ventas en Efectivo - Retiros vs Conteo Físico.'
        : 'Haz clic en cualquier registro de la tabla para visualizar su ticket detallado.';

  return (
    <DashboardLayout
      variant={isAdmin ? 'admin' : isAlmacen ? 'warehouse' : 'pos'}
      employeeName={employeeName}
      employeeRole={employeeRole}
    >
      <div className="py-space-lg flex flex-col w-full gap-space-lg max-w-7xl mx-auto">
        {/* Encabezado y Tabs */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-space-md">
          <div>
            <div className="flex items-center gap-space-xs text-outline mb-1">
              <span className="font-label-sm text-label-sm uppercase tracking-wider">
                Módulo de Reportes
              </span>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="font-label-sm text-label-sm text-primary font-bold uppercase tracking-wider">
                {currentBreadcrumb}
              </span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
              {currentTitle}
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {currentSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-sm w-full md:w-auto">
            <div className="bg-surface-container-lowest p-1 rounded-xl shadow-sm flex flex-wrap items-center gap-1 flex-1 sm:flex-initial justify-center">
              {(!isAlmacen || isAdmin) && (
                <button
                  type="button"
                  onClick={() => setActiveTab('ventas')}
                  className={`px-space-md py-2 rounded-lg font-label-lg text-label-lg transition-all cursor-pointer ${
                    activeTab === 'ventas'
                      ? 'bg-primary-container text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Ventas ({sales.length})
                </button>
              )}

              {(isAlmacen || isAdmin) && (
                <button
                  type="button"
                  onClick={() => setActiveTab('compras')}
                  className={`px-space-md py-2 rounded-lg font-label-lg text-label-lg transition-all cursor-pointer ${
                    activeTab === 'compras'
                      ? 'bg-primary-container text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Compras ({purchases.length})
                </button>
              )}

              {(!isAlmacen || isAdmin) && (
                <button
                  type="button"
                  onClick={() => setActiveTab('cortes')}
                  className={`px-space-md py-2 rounded-lg font-label-lg text-label-lg transition-all cursor-pointer ${
                    activeTab === 'cortes'
                      ? 'bg-primary-container text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Cortes ({cashCuts.length})
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('estadisticas')}
                className={`px-space-md py-2 rounded-lg font-label-lg text-label-lg transition-all cursor-pointer ${
                  activeTab === 'estadisticas'
                    ? 'bg-primary-container text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Estadísticas
              </button>
            </div>

            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-space-xs px-space-md py-2.5 rounded-xl bg-surface-container-lowest hover:bg-surface-container text-on-surface shadow-sm font-label-lg text-label-lg transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                refresh
              </span>
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-space-md rounded-xl bg-error-container text-on-error-container font-body-md">
            Error al consultar reportes: {error}
          </div>
        )}

        {activeTab === 'estadisticas' ? (
          isAdmin ? (
            <div className="flex flex-col gap-space-lg">
              <ReportesEstadisticasTab
                resumen={resumen}
                loadingResumen={loading}
                role="Vendedor"
              />
              <ReportesEstadisticasTab
                resumen={resumen}
                loadingResumen={loading}
                role="Almacen"
              />
            </div>
          ) : (
            <ReportesEstadisticasTab
              resumen={resumen}
              loadingResumen={loading}
              role={isAlmacen ? 'Almacen' : 'Vendedor'}
            />
          )
        ) : activeTab === 'cortes' && (!isAlmacen || isAdmin) ? (
          <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider select-none">
                    <th className="py-3.5 px-space-md font-semibold">Folio</th>
                    <th className="py-3.5 px-space-md font-semibold">Cajero</th>
                    <th className="py-3.5 px-space-md font-semibold">Periodo</th>
                    <th className="py-3.5 px-space-md font-semibold text-right">
                      Fondo Inicial
                    </th>
                    <th className="py-3.5 px-space-md font-semibold text-right">
                      Ventas Efectivo
                    </th>
                    <th className="py-3.5 px-space-md font-semibold text-right">
                      Retiros
                    </th>
                    <th className="py-3.5 px-space-md font-semibold text-right">
                      Esperado
                    </th>
                    <th className="py-3.5 px-space-md font-semibold text-right">
                      Conteo Físico
                    </th>
                    <th className="py-3.5 px-space-md font-semibold text-center">
                      Diferencia
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container text-on-surface font-body-md text-body-md">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-10 px-space-md text-center text-on-surface-variant"
                      >
                        Cargando historial de cortes de caja desde MySQL...
                      </td>
                    </tr>
                  ) : cashCuts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-10 px-space-md text-center text-on-surface-variant"
                      >
                        No hay cortes de caja registrados todavía.
                      </td>
                    </tr>
                  ) : (
                    cashCuts.map((corte) => {
                      const hasArqueo =
                        corte.conteo_fisico !== null &&
                        corte.conteo_fisico !== undefined;
                      const diff = Number(corte.diferencia || 0);
                      const diffClass = !hasArqueo
                        ? 'bg-surface-container-high text-on-surface-variant'
                        : diff > 0
                          ? 'bg-primary-fixed text-on-primary-fixed'
                          : diff < 0
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-secondary-fixed text-on-secondary-fixed';

                      return (
                        <tr
                          key={corte.id_corte_caja}
                          onClick={() => setSelectedCashCut(corte)}
                          className="hover:bg-primary-fixed/25 transition-colors cursor-pointer"
                          title="Clic para ver el resumen completo del corte"
                        >
                          <td className="py-3.5 px-space-md font-code-num font-bold text-primary">
                            #{corte.id_corte_caja}
                          </td>
                          <td className="py-3.5 px-space-md font-semibold">
                            {corte.nombre_empleado}
                          </td>
                          <td className="py-3.5 px-space-md font-code-num text-body-sm text-on-surface-variant">
                            <div>{formatDateTime(corte.f_inicio)}</div>
                            <div className="text-outline">
                              {formatDateTime(corte.f_fin)}
                            </div>
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num">
                            {formatCurrency(corte.monto_inicial)}
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num text-secondary font-semibold">
                            {formatCurrency(corte.total_efectivo)}
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num text-error">
                            {formatCurrency(corte.retiros_efectivo)}
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num font-bold">
                            {formatCurrency(corte.efectivo_esperado)}
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num font-bold">
                            {hasArqueo
                              ? formatCurrency(corte.conteo_fisico)
                              : '—'}
                          </td>
                          <td className="py-3.5 px-space-md text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-code-num text-label-sm font-bold ${diffClass}`}
                            >
                              {hasArqueo
                                ? `${corte.estado_diferencia} (${diff > 0 ? '+' : ''}${formatCurrency(diff)})`
                                : 'Sin arqueo'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'ventas' ? (
          <>
            {/* KPIs de Ventas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <span className="font-label-md text-label-md text-on-surface-variant block">
                  Total de Ventas
                </span>
                <span className="font-headline-lg text-headline-lg text-primary font-bold mt-1 block">
                  {sales.length}
                </span>
              </div>
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <span className="font-label-md text-label-md text-on-surface-variant block">
                  Ingresos Acumulados
                </span>
                <span className="font-headline-lg text-headline-lg text-secondary font-bold mt-1 block">
                  {formatCurrency(salesSummary.totalRevenue)}
                </span>
              </div>
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <span className="font-label-md text-label-md text-on-surface-variant block">
                  Métodos de Pago
                </span>
                <div className="flex flex-wrap items-center gap-space-sm mt-2">
                  <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm font-bold">
                    Efectivo: {salesSummary.cashCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-label-sm font-bold">
                    Tarjeta: {salesSummary.cardCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Tabla de Ventas */}
            <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider select-none">
                      <th className="py-3.5 px-space-md font-semibold">Folio</th>
                      <th className="py-3.5 px-space-md font-semibold">
                        Fecha y Hora
                      </th>
                      <th className="py-3.5 px-space-md font-semibold">Empleado</th>
                      <th className="py-3.5 px-space-md font-semibold">Cliente</th>
                      <th className="py-3.5 px-space-md font-semibold text-center">
                        Método de Pago
                      </th>
                      <th className="py-3.5 px-space-md font-semibold text-center">
                        Piezas
                      </th>
                      <th className="py-3.5 px-space-md font-semibold text-right">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container text-on-surface font-body-md text-body-md">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 px-space-md text-center text-on-surface-variant"
                        >
                          Cargando historial de ventas desde MySQL...
                        </td>
                      </tr>
                    ) : sales.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 px-space-md text-center text-on-surface-variant"
                        >
                          No hay ventas registradas todavía.
                        </td>
                      </tr>
                    ) : (
                      sales.map((sale) => (
                        <tr
                          key={sale.id_venta}
                          onClick={() => handleSaleRowClick(sale.id_venta)}
                          className="hover:bg-primary-fixed/25 transition-colors cursor-pointer"
                          title="Clic para ver el ticket de venta"
                        >
                          <td className="py-3.5 px-space-md font-code-num font-bold text-primary">
                            #{sale.id_venta}
                          </td>
                          <td className="py-3.5 px-space-md font-code-num text-body-sm text-on-surface-variant">
                            {formatDateTime(sale.fecha_venta)}
                          </td>
                          <td className="py-3.5 px-space-md font-semibold">
                            {sale.nombre_empleado}
                          </td>
                          <td className="py-3.5 px-space-md">
                            <div>{sale.nombre_cliente}</div>
                            <div className="font-body-sm text-body-sm text-outline">
                              {sale.correo}
                            </div>
                          </td>
                          <td className="py-3.5 px-space-md text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-bold ${
                                sale.m_pago === 'Efectivo'
                                  ? 'bg-secondary-fixed text-on-secondary-fixed'
                                  : 'bg-primary-fixed text-on-primary-fixed'
                              }`}
                            >
                              {sale.m_pago}
                            </span>
                          </td>
                          <td className="py-3.5 px-space-md text-center font-code-num">
                            {sale.total_piezas}
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num font-bold text-on-surface">
                            {formatCurrency(sale.total)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* KPIs de Compras */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <span className="font-label-md text-label-md text-on-surface-variant block">
                  Total de Compras
                </span>
                <span className="font-headline-lg text-headline-lg text-primary font-bold mt-1 block">
                  {purchases.length}
                </span>
              </div>
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <span className="font-label-md text-label-md text-on-surface-variant block">
                  Inversión Acumulada
                </span>
                <span className="font-headline-lg text-headline-lg text-tertiary font-bold mt-1 block">
                  {formatCurrency(purchasesSummary.totalSpent)}
                </span>
              </div>
              <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
                <span className="font-label-md text-label-md text-on-surface-variant block">
                  Unidades Ingresadas
                </span>
                <span className="font-headline-lg text-headline-lg text-secondary font-bold mt-1 block">
                  {purchasesSummary.totalUnits} uds
                </span>
              </div>
            </div>

            {/* Tabla de Compras */}
            <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider select-none">
                      <th className="py-3.5 px-space-md font-semibold">Folio</th>
                      <th className="py-3.5 px-space-md font-semibold">Fecha</th>
                      <th className="py-3.5 px-space-md font-semibold">
                        Proveedor
                      </th>
                      <th className="py-3.5 px-space-md font-semibold">
                        Empleado (Almacén)
                      </th>
                      <th className="py-3.5 px-space-md font-semibold text-center">
                        Unidades
                      </th>
                      <th className="py-3.5 px-space-md font-semibold text-right">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container text-on-surface font-body-md text-body-md">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 px-space-md text-center text-on-surface-variant"
                        >
                          Cargando historial de compras desde MySQL...
                        </td>
                      </tr>
                    ) : purchases.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 px-space-md text-center text-on-surface-variant"
                        >
                          No hay compras registradas todavía.
                        </td>
                      </tr>
                    ) : (
                      purchases.map((purchase) => (
                        <tr
                          key={purchase.id_compra}
                          onClick={() =>
                            handlePurchaseRowClick(purchase.id_compra)
                          }
                          className="hover:bg-primary-fixed/25 transition-colors cursor-pointer"
                          title="Clic para ver el ticket de compra"
                        >
                          <td className="py-3.5 px-space-md font-code-num font-bold text-primary">
                            #{purchase.id_compra}
                          </td>
                          <td className="py-3.5 px-space-md font-code-num text-body-sm text-on-surface-variant">
                            {formatDateTime(purchase.fecha_compra)}
                          </td>
                          <td className="py-3.5 px-space-md">
                            <div className="font-semibold">
                              {purchase.nombre_proveedor}
                            </div>
                            <div className="font-body-sm text-body-sm text-outline">
                              {purchase.tel}
                            </div>
                          </td>
                          <td className="py-3.5 px-space-md">
                            {purchase.nombre_empleado}
                          </td>
                          <td className="py-3.5 px-space-md text-center font-code-num">
                            {purchase.total_piezas}
                          </td>
                          <td className="py-3.5 px-space-md text-right font-code-num font-bold text-on-surface">
                            {formatCurrency(purchase.total)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {loadingTicket && (
        <div className="fixed bottom-4 right-4 bg-inverse-surface text-inverse-on-surface px-4 py-2 rounded-lg shadow-lg font-label-md text-label-md">
          Cargando ticket...
        </div>
      )}

      {(!isAlmacen || isAdmin) && (
        <>
          <SaleTicketModal
            sale={selectedSaleTicket}
            onClose={() => setSelectedSaleTicket(null)}
          />
          <CashCutTicketModal
            corte={selectedCashCut}
            onClose={() => setSelectedCashCut(null)}
          />
        </>
      )}

      {(isAlmacen || isAdmin) && (
        <PurchaseTicketModal
          purchase={selectedPurchaseTicket}
          onClose={() => setSelectedPurchaseTicket(null)}
        />
      )}
    </DashboardLayout>
  );
}
