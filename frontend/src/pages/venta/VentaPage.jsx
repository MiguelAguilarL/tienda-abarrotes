import { useCallback, useState } from 'react';
import CashCutTicketModal from '../../components/common/CashCutTicketModal';
import Modal from '../../components/common/Modal';
import SaleTicketModal from '../../components/common/SaleTicketModal';
import DashboardLayout from '../../components/layout/DashboardLayout';
import CashCutModal from '../../components/venta/CashCutModal';
import CatalogSearch from '../../components/venta/CatalogSearch';
import CategoryFilter from '../../components/venta/CategoryFilter';
import CheckoutModal from '../../components/venta/CheckoutModal';
import ProductCatalogTable from '../../components/venta/ProductCatalogTable';
import TicketSummary from '../../components/venta/TicketSummary';
import { usePosCart } from '../../hooks/usePosCart';
import {
  clearActiveCashShift,
  getActiveCashShift,
  getSessionEmployee,
  setActiveCashShift,
  tiendaApi,
} from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

/**
 * Pantalla Terminal Punto de Venta (/venta) con registro real de ventas en MySQL.
 */
export default function VentaPage() {
  const [checkoutMethod, setCheckoutMethod] = useState(null);
  const [issuedTicket, setIssuedTicket] = useState(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showCashCutModal, setShowCashCutModal] = useState(false);
  const [issuedCashCut, setIssuedCashCut] = useState(null);

  const sessionEmp = getSessionEmployee();
  const employee = sessionEmp || {
    id_empleado: 1,
    nombre_empleado: 'Carlos López',
    puesto: 'Vendedor',
  };

  const [activeShift, setActiveShift] = useState(() =>
    getActiveCashShift(employee.id_empleado),
  );

  const handleOpenShift = (shiftData) => {
    setActiveCashShift(shiftData);
    setActiveShift(shiftData);
  };

  const handleCorteCreated = (corte) => {
    clearActiveCashShift();
    setActiveShift(null);
    setShowCashCutModal(false);
    setIssuedCashCut(corte);
  };

  const handleRequestCheckout = useCallback(
    (method) => {
      if (!activeShift) {
        setShowCashCutModal(true);
        return;
      }
      setCheckoutMethod(method);
    },
    [activeShift],
  );

  const pos = usePosCart({ onRequestCheckout: handleRequestCheckout });

  const handleConfirmSale = async (clientAndPaymentPayload, cashInfo) => {
    const items = pos.ticketItems.map((item) => ({
      id_producto: item.id_producto,
      cantidad_venta: item.cantidad,
    }));

    const createdSale = await tiendaApi.createVenta({
      ...clientAndPaymentPayload,
      items,
    });

    pos.clearTicket();
    pos.reloadProducts();
    setCheckoutMethod(null);
    setIssuedTicket({
      ...createdSale,
      ...(cashInfo || {}),
    });
  };

  return (
    <DashboardLayout
      variant="pos"
      employeeName={employee.nombre_empleado}
      employeeRole={employee.puesto}
    >
      <div className="flex flex-col w-full pb-space-lg">
        {/* Barra de estado de Turno y Corte de Caja */}
        <div className="mt-space-sm bg-surface-container-lowest rounded-xl px-space-md py-2.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body-sm font-body-sm text-on-surface-variant flex-wrap">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                activeShift ? 'bg-secondary animate-pulse' : 'bg-outline'
              }`}
            />
            {activeShift ? (
              <span>
                Turno activo desde{' '}
                <strong className="font-code-num text-on-surface">
                  {formatDateTime(activeShift.f_inicio)}
                </strong>{' '}
                • Fondo inicial:{' '}
                <strong className="font-code-num text-primary">
                  {formatCurrency(activeShift.monto_inicial)}
                </strong>
              </span>
            ) : (
              <span className="text-error font-semibold">
                Caja cerrada: debes abrir un turno de caja (fondo inicial de $0 a $2,000 MXN) para poder realizar ventas.
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCashCutModal(true)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg font-label-md text-label-md font-semibold transition-colors cursor-pointer shrink-0 ${
              activeShift
                ? 'bg-primary-container hover:bg-primary text-on-primary shadow-sm'
                : 'bg-secondary hover:bg-secondary/90 text-on-secondary shadow-sm'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              point_of_sale
            </span>
            <span>{activeShift ? 'Realizar Corte de Caja' : 'Abrir Turno de Caja'}</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-space-md w-full items-start mt-space-sm">
          <div className="w-full lg:w-[69%] flex flex-col gap-space-sm">
            <CatalogSearch
              searchInputRef={pos.searchInputRef}
              searchQuery={pos.searchQuery}
              onSearchChange={pos.setSearchQuery}
              onOpenShortcuts={() => setShowShortcuts(true)}
            />

            <CategoryFilter
              selectedCategory={pos.selectedCategory}
              onSelectCategory={pos.setSelectedCategory}
              totalCount={pos.totalCatalogCount}
            />

            <ProductCatalogTable
              products={pos.filteredProducts}
              loading={pos.loading}
              error={pos.error}
              disabled={!activeShift}
              onAddProduct={(prod) => {
                if (!activeShift) {
                  setShowCashCutModal(true);
                  return;
                }
                pos.addProductToTicket(prod);
              }}
            />
          </div>

          <TicketSummary
            saleId="Nueva"
            items={pos.ticketItems}
            totals={pos.totals}
            disabled={!activeShift}
            onUpdateQty={pos.updateItemQty}
            onRemoveItem={pos.removeItem}
            onClearTicket={pos.clearTicket}
            onCheckout={(method) => {
              if (!activeShift) {
                setShowCashCutModal(true);
                return;
              }
              if (pos.ticketItems.length > 0) {
                setCheckoutMethod(method);
              }
            }}
          />
        </div>
      </div>

      <CheckoutModal
        key={checkoutMethod && pos.ticketItems.length > 0 ? `${checkoutMethod}-${pos.totals.totalAmount}` : 'closed'}
        isOpen={Boolean(checkoutMethod) && pos.ticketItems.length > 0}
        method={checkoutMethod}
        totalAmount={pos.totals.totalAmount}
        totalPieces={pos.totals.totalPieces}
        employee={employee}
        onClose={() => setCheckoutMethod(null)}
        onConfirmSale={handleConfirmSale}
      />

      <SaleTicketModal
        sale={issuedTicket}
        onClose={() => setIssuedTicket(null)}
      />

      <CashCutModal
        key={showCashCutModal ? `open-${activeShift?.f_inicio || 'new'}` : 'closed'}
        isOpen={showCashCutModal}
        onClose={() => setShowCashCutModal(false)}
        employee={employee}
        activeShift={activeShift}
        onOpenShift={handleOpenShift}
        onCorteCreated={handleCorteCreated}
      />

      <CashCutTicketModal
        corte={issuedCashCut}
        onClose={() => setIssuedCashCut(null)}
      />

      {/* Modal de Atajos */}
      <Modal
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
        title="Atajos de Teclado POS"
        icon="keyboard"
      >
        <ul className="space-y-2.5 font-body-md text-body-md">
          <li className="flex justify-between items-center py-1.5 border-b border-surface-container">
            <span>Enfocar buscador de productos</span>
            <kbd className="px-2 py-0.5 rounded bg-surface-container-high font-code-num text-label-md">
              F2
            </kbd>
          </li>
          <li className="flex justify-between items-center py-1.5 border-b border-surface-container">
            <span>Cobrar en Efectivo</span>
            <kbd className="px-2 py-0.5 rounded bg-surface-container-high font-code-num text-label-md">
              F9
            </kbd>
          </li>
          <li className="flex justify-between items-center py-1.5 border-b border-surface-container">
            <span>Cobrar con Tarjeta</span>
            <kbd className="px-2 py-0.5 rounded bg-surface-container-high font-code-num text-label-md">
              F10
            </kbd>
          </li>
          <li className="flex justify-between items-center py-1.5">
            <span>Cobrar y emitir ticket</span>
            <kbd className="px-2 py-0.5 rounded bg-surface-container-high font-code-num text-label-md">
              F12
            </kbd>
          </li>
        </ul>
      </Modal>
    </DashboardLayout>
  );
}
