import { formatCurrency, formatDateTime } from '../../utils/formatters';
import Modal from './Modal';

/**
 * Modal reutilizable que muestra el resumen/ticket oficial de un Corte de Caja.
 */
export default function CashCutTicketModal({ corte, onClose }) {
  if (!corte) return null;

  const hasArqueo = corte.conteo_fisico !== null && corte.conteo_fisico !== undefined;
  const diff = Number(corte.diferencia || 0);
  const diffBadgeClass = !hasArqueo
    ? 'bg-surface-container-high text-on-surface-variant'
    : diff > 0
      ? 'bg-primary-fixed text-on-primary-fixed'
      : diff < 0
        ? 'bg-error-container text-on-error-container'
        : 'bg-secondary-fixed text-on-secondary-fixed';

  return (
    <Modal
      isOpen={Boolean(corte)}
      onClose={onClose}
      title={`Resumen de Corte de Caja #${corte.id_corte_caja}`}
      icon="point_of_sale"
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col gap-space-md">
        {/* Cabecera */}
        <div className="bg-surface-container-low rounded-xl p-space-md grid grid-cols-1 sm:grid-cols-2 gap-2 font-body-sm text-body-sm">
          <div>
            <span className="text-outline block">Cajero</span>
            <span className="font-semibold text-on-surface">
              {corte.nombre_empleado} (ID: {corte.id_empleado})
            </span>
          </div>
          <div>
            <span className="text-outline block">Ventas en Turno</span>
            <span className="font-code-num font-bold text-primary">
              {corte.num_ventas} tickets
            </span>
          </div>
          <div>
            <span className="text-outline block">Apertura</span>
            <span className="font-code-num text-on-surface">
              {formatDateTime(corte.f_inicio)}
            </span>
          </div>
          <div>
            <span className="text-outline block">Cierre</span>
            <span className="font-code-num text-on-surface">
              {formatDateTime(corte.f_fin)}
            </span>
          </div>
        </div>

        {/* Fórmula de Efectivo */}
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-space-md flex flex-col gap-2 font-body-md text-body-md">
          <div className="flex justify-between items-center text-on-surface-variant">
            <span>Fondo Inicial</span>
            <span className="font-code-num font-semibold text-on-surface">
              {formatCurrency(corte.monto_inicial)}
            </span>
          </div>
          <div className="flex justify-between items-center text-on-surface-variant">
            <span>(+) Ventas Totales en Efectivo</span>
            <span className="font-code-num font-semibold text-secondary">
              +{formatCurrency(corte.total_efectivo)}
            </span>
          </div>
          <div className="flex justify-between items-center text-on-surface-variant">
            <span>(-) Retiros de Efectivo</span>
            <span className="font-code-num font-semibold text-error">
              -{formatCurrency(corte.retiros_efectivo || 0)}
            </span>
          </div>

          <div className="h-[1px] bg-surface-container-high my-1" />

          <div className="flex justify-between items-center font-semibold text-on-surface">
            <span>Efectivo Esperado en Caja</span>
            <span className="font-code-num text-headline-sm font-bold text-primary">
              {formatCurrency(corte.efectivo_esperado)}
            </span>
          </div>

          <div className="flex justify-between items-center text-on-surface-variant">
            <span>Conteo Físico Ingresado</span>
            <span className="font-code-num font-bold text-on-surface">
              {hasArqueo ? formatCurrency(corte.conteo_fisico) : 'No registrado'}
            </span>
          </div>

          <div className="flex justify-between items-center pt-1">
            <span className="font-label-lg text-label-lg text-on-surface font-bold">
              Diferencia
            </span>
            <span
              className={`px-3 py-1 rounded-full font-code-num text-label-md font-bold ${diffBadgeClass}`}
            >
              {hasArqueo
                ? `${corte.estado_diferencia}: ${diff > 0 ? '+' : ''}${formatCurrency(diff)}`
                : 'Sin arqueo'}
            </span>
          </div>
        </div>

        {/* Referencia de Tarjeta y Total General */}
        <div className="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-1.5 font-body-sm text-body-sm">
          <div className="flex justify-between items-center text-on-surface-variant">
            <span>Ventas con Tarjeta (referencia)</span>
            <span className="font-code-num font-semibold text-on-surface">
              {formatCurrency(corte.total_tarjeta)}
            </span>
          </div>
          <div className="flex justify-between items-center text-on-surface font-semibold">
            <span>Ventas Totales del Turno</span>
            <span className="font-code-num font-bold text-on-surface">
              {formatCurrency(corte.total_ventas)}
            </span>
          </div>
        </div>

        {corte.observaciones && (
          <div className="bg-surface-container-low rounded-xl p-space-sm font-body-sm text-body-sm text-on-surface-variant">
            <span className="font-semibold text-on-surface block mb-0.5">
              Observaciones:
            </span>
            {corte.observaciones}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-space-md py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold transition-colors cursor-pointer"
          >
            Cerrar Resumen
          </button>
        </div>
      </div>
    </Modal>
  );
}
