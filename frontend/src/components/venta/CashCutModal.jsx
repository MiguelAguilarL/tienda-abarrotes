import { useEffect, useState } from 'react';
import { tiendaApi } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import Modal from '../common/Modal';

/**
 * Modal de apertura de turno y cierre de caja con arqueo físico obligatorio:
 * Efectivo Esperado = Fondo Inicial + Ventas Totales en Efectivo - Retiros de Efectivo
 * Diferencia = Conteo Físico - Efectivo Esperado (Sobrante / Faltante / Cuadrado)
 */
export default function CashCutModal({
  isOpen,
  onClose,
  employee,
  activeShift,
  onOpenShift,
  onCorteCreated,
}) {
  const [openingAmount, setOpeningAmount] = useState('500');
  const [preview, setPreview] = useState(null);
  const [retiros, setRetiros] = useState('0');
  const [conteoFisico, setConteoFisico] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !activeShift) {
      return undefined;
    }

    let active = true;

    tiendaApi
      .previewCorteCaja({
        id_empleado: employee.id_empleado,
        f_inicio: activeShift.f_inicio,
        monto_inicial: activeShift.monto_inicial,
      })
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [isOpen, activeShift, employee.id_empleado]);

  const loadingPreview = Boolean(isOpen && activeShift && !preview && !error);

  const handleStartShift = (e) => {
    e.preventDefault();
    const parsed = Number(openingAmount);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 2000) {
      setError('El fondo inicial debe estar entre $0.00 y $2,000.00 MXN.');
      return;
    }
    setError('');
    onOpenShift({
      id_empleado: employee.id_empleado,
      monto_inicial: Number(parsed.toFixed(2)),
      f_inicio: new Date().toISOString(),
    });
    onClose();
  };

  const fondoInicial = Number(preview?.monto_inicial ?? activeShift?.monto_inicial ?? 0);
  const ventasEfectivo = Number(preview?.total_efectivo ?? 0);
  const ventasTarjeta = Number(preview?.total_tarjeta ?? 0);
  const retirosNum = Math.max(0, Number(retiros) || 0);
  const efectivoEsperado = Number(
    (fondoInicial + ventasEfectivo - retirosNum).toFixed(2),
  );
  const hasConteo = conteoFisico !== '' && Number.isFinite(Number(conteoFisico));
  const conteoNum = hasConteo ? Number(conteoFisico) : 0;
  const diferencia = hasConteo
    ? Number((conteoNum - efectivoEsperado).toFixed(2))
    : 0;
  const estadoDiferencia =
    diferencia > 0 ? 'Sobrante' : diferencia < 0 ? 'Faltante' : 'Cuadrado';

  const handleCloseShift = async (e) => {
    e.preventDefault();
    if (!hasConteo || conteoNum < 0) {
      setError('Debes ingresar el conteo físico de efectivo para cerrar la caja.');
      return;
    }
    if (retirosNum < 0) {
      setError('Los retiros de efectivo no pueden ser negativos.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await tiendaApi.createCorteCaja({
        id_empleado: employee.id_empleado,
        monto_inicial: fondoInicial,
        f_inicio: activeShift.f_inicio,
        f_fin: new Date().toISOString(),
        retiros_efectivo: retirosNum,
        conteo_fisico: conteoNum,
        observaciones,
      });
      onCorteCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activeShift ? 'Cierre y Corte de Caja' : 'Abrir Turno de Caja'}
      icon="point_of_sale"
      maxWidth="max-w-lg"
    >
      {!activeShift ? (
        <form onSubmit={handleStartShift} className="flex flex-col gap-space-md">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Registra el <strong>Fondo Inicial</strong> en efectivo para iniciar el turno de{' '}
            <strong>{employee.nombre_empleado}</strong>.
          </p>

          {error && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container font-body-sm text-body-sm">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="opening-amount"
              className="font-label-md text-label-md text-on-surface font-semibold"
            >
              Fondo Inicial en Caja (MXN) *
            </label>
            <input
              id="opening-amount"
              type="number"
              min="0"
              max="2000"
              step="0.01"
              required
              value={openingAmount}
              onChange={(e) => setOpeningAmount(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low text-on-surface font-code-num text-body-lg focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
            <span className="font-body-sm text-body-sm text-outline">
              Rango permitido: mínimo $0.00 MXN — máximo $2,000.00 MXN.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-space-md py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-lg text-label-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-space-md py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold cursor-pointer"
            >
              Iniciar Turno
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleCloseShift} className="flex flex-col gap-space-md">
          {error && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container font-body-sm text-body-sm">
              {error}
            </div>
          )}

          {loadingPreview ? (
            <div className="py-6 text-center text-on-surface-variant font-body-md">
              Calculando ventas del turno desde MySQL...
            </div>
          ) : (
            <>
              <div className="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-1.5 font-body-sm text-body-sm">
                <div className="flex justify-between">
                  <span className="text-outline">Inicio de Turno:</span>
                  <span className="font-code-num text-on-surface">
                    {formatDateTime(activeShift.f_inicio)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-outline">Tickets Emitidos:</span>
                  <span className="font-code-num font-bold text-primary">
                    {preview?.num_ventas ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-outline">Fondo Inicial:</span>
                  <span className="font-code-num font-semibold text-on-surface">
                    {formatCurrency(fondoInicial)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-outline">(+) Ventas en Efectivo:</span>
                  <span className="font-code-num font-semibold text-secondary">
                    +{formatCurrency(ventasEfectivo)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-outline">Ventas con Tarjeta (ref.):</span>
                  <span className="font-code-num text-on-surface-variant">
                    {formatCurrency(ventasTarjeta)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="cash-withdrawals"
                    className="font-label-md text-label-md text-on-surface font-semibold"
                  >
                    (-) Retiros de Efectivo
                  </label>
                  <input
                    id="cash-withdrawals"
                    type="number"
                    min="0"
                    step="0.01"
                    value={retiros}
                    onChange={(e) => setRetiros(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low text-on-surface font-code-num focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="physical-count"
                    className="font-label-md text-label-md text-on-surface font-semibold"
                  >
                    Conteo Físico en Caja *
                  </label>
                  <input
                    id="physical-count"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={conteoFisico}
                    onChange={(e) => setConteoFisico(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low text-on-surface font-code-num focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>
              </div>

              {/* Resumen automático */}
              <div className="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="font-label-md text-label-md text-on-surface-variant">
                    Efectivo Esperado (Fondo + Efectivo - Retiros)
                  </span>
                  <span className="font-code-num text-headline-sm font-bold text-primary">
                    {formatCurrency(efectivoEsperado)}
                  </span>
                </div>

                <div className="flex justify-between items-center pt-1 border-t border-surface-container-high">
                  <span className="font-label-lg text-label-lg text-on-surface font-bold">
                    Diferencia Automática
                  </span>
                  {hasConteo ? (
                    <span
                      className={`px-3 py-1 rounded-full font-code-num text-label-md font-bold ${
                        diferencia > 0
                          ? 'bg-primary-fixed text-on-primary-fixed'
                          : diferencia < 0
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-secondary-fixed text-on-secondary-fixed'
                      }`}
                    >
                      {estadoDiferencia}: {diferencia > 0 ? '+' : ''}
                      {formatCurrency(diferencia)}
                    </span>
                  ) : (
                    <span className="font-body-sm text-body-sm text-outline">
                      Ingresa el conteo físico
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="cash-cut-notes"
                  className="font-label-md text-label-md text-on-surface"
                >
                  Observaciones (opcional)
                </label>
                <input
                  id="cash-cut-notes"
                  type="text"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Ej. Retiro parcial a caja fuerte..."
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-space-md py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-lg text-label-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !hasConteo}
                  className="px-space-md py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {submitting ? 'Registrando...' : 'Confirmar Corte de Caja'}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </Modal>
  );
}
