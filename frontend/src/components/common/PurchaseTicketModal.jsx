import { formatCurrency, formatDateTime } from '../../utils/formatters';
import Modal from './Modal';

/**
 * Modal reutilizable que muestra el Ticket de Compra completo.
 */
export default function PurchaseTicketModal({ purchase, onClose }) {
  if (!purchase) return null;

  return (
    <Modal
      isOpen={Boolean(purchase)}
      onClose={onClose}
      title={`Ticket de Compra #${purchase.id_compra}`}
      icon="local_shipping"
      maxWidth="max-w-md"
    >
      <div className="flex flex-col gap-space-md">
        {/* Encabezado */}
        <div className="text-center border-b border-dashed border-outline-variant pb-space-sm">
          <div className="font-headline-sm text-headline-sm font-bold text-primary">
            TiendaAbarrotes
          </div>
          <div className="font-body-sm text-body-sm text-on-surface-variant">
            Comprobante de Recepción de Compra
          </div>
          <div className="font-code-num text-body-sm text-outline mt-1">
            {formatDateTime(purchase.fecha_compra)}
          </div>
        </div>

        {/* Metadatos de proveedor y empleado */}
        <div className="bg-surface-container-low rounded-lg p-space-sm space-y-1 font-body-sm text-body-sm">
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Folio (id_compra):</span>
            <span className="font-code-num font-bold text-primary">
              #{purchase.id_compra}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Proveedor:</span>
            <span className="font-semibold text-on-surface text-right">
              {purchase.nombre_proveedor}
            </span>
          </div>
          {purchase.tel && (
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Tel. Proveedor:</span>
              <span className="font-code-num text-on-surface">{purchase.tel}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Recibió (Almacén):</span>
            <span className="font-semibold text-on-surface">
              {purchase.nombre_empleado}
            </span>
          </div>
        </div>

        {/* Detalle de d_compra */}
        <div className="max-h-60 overflow-y-auto divide-y divide-surface-container">
          {(purchase.detalles || []).map((item) => (
            <div
              key={item.id_d_compra || item.id_producto}
              className="py-2 flex items-center justify-between gap-2 font-body-md text-body-md"
            >
              <div className="min-w-0">
                <div className="font-semibold text-on-surface truncate">
                  {item.cantidad_compra}x {item.nombre_producto}
                </div>
                <div className="font-code-num text-body-sm text-outline">
                  Costo unitario: {formatCurrency(item.costo)}
                </div>
              </div>
              <span className="font-code-num font-bold text-on-surface shrink-0">
                {formatCurrency(item.subtotal)}
              </span>
            </div>
          ))}
        </div>

        {/* Total */}
        <div className="border-t border-dashed border-outline-variant pt-space-sm">
          <div className="flex justify-between items-baseline">
            <span className="font-label-lg text-label-lg text-on-surface">
              TOTAL ({purchase.total_piezas} uds)
            </span>
            <span className="font-headline-md text-headline-md font-bold text-primary">
              {formatCurrency(purchase.total)} MXN
            </span>
          </div>
        </div>

        <div className="flex justify-end pt-space-xs">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg transition-colors cursor-pointer"
          >
            Cerrar Ticket
          </button>
        </div>
      </div>
    </Modal>
  );
}
