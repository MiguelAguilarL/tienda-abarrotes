import { useState } from 'react';
import { tiendaApi } from '../../services/api';
import Modal from '../common/Modal';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

/**
 * Tarjeta de inicio de sesión sin contraseña (híbrido: ID rápido + tarjetas de perfiles)
 * conectada a GET /api/empleados.
 */
export default function LoginCard({
  employees = [],
  loadingEmployees = false,
  apiError = null,
  onLoginSuccess,
}) {
  const [employeeInput, setEmployeeInput] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success'
  const [validationError, setValidationError] = useState('');
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    if (adminLoading) return;
    setAdminError('');
    setAdminLoading(true);
    try {
      const adminUser = await tiendaApi.loginAdmin(adminPassword);
      setShowAdminModal(false);
      setAdminPassword('');
      onLoginSuccess({ employee: adminUser });
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setAdminLoading(false);
    }
  };

  const startLogin = (employee) => {
    if (status !== 'idle') return;
    setValidationError('');
    setSelectedId(employee.id_empleado);
    setStatus('loading');
    setTimeout(() => {
      setStatus('success');
      setTimeout(() => {
        onLoginSuccess({ employee });
      }, 280);
    }, 260);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (status !== 'idle') return;
    setValidationError('');

    const query = employeeInput.trim().toLowerCase();
    if (!query) {
      setValidationError('Ingresa un ID o nombre de empleado, o selecciona una tarjeta.');
      return;
    }

    const matched = employees.find(
      (emp) =>
        String(emp.id_empleado) === query ||
        emp.nombre_empleado.toLowerCase() === query ||
        emp.nombre_empleado.toLowerCase().includes(query),
    );

    if (!matched) {
      setValidationError(
        'Empleado no encontrado en la base de datos. Verifica el ID o nombre.',
      );
      return;
    }

    startLogin(matched);
  };

  return (
    <div className="flex flex-col w-full items-center justify-center py-space-md sm:py-space-xl relative">
      <div className="absolute -top-12 -left-12 w-72 h-72 rounded-full bg-primary-fixed/25 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 -right-10 w-80 h-80 rounded-full bg-surface-container/60 blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-[540px] bg-surface-container-lowest rounded-xl shadow-[0_12px_36px_-6px_rgba(19,27,46,0.06),0_4px_16px_-2px_rgba(19,27,46,0.03)] p-6 sm:p-9 transition-all duration-300">
        <div className="flex items-start justify-between gap-3 mb-space-lg">
          <div className="text-left">
            <div className="w-12 h-12 rounded-xl bg-primary-fixed flex items-center justify-center mb-space-sm shadow-sm">
              <span className="material-symbols-outlined text-primary text-[26px]">
                storefront
              </span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight font-bold">
              Acceso de Empleados
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              Ingresa con tu ID o selecciona tu perfil en un clic
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 font-code-num text-label-sm text-on-secondary-fixed bg-secondary-fixed/70 px-2.5 py-1 rounded-full shrink-0">
            <span className="w-2 h-2 rounded-full bg-secondary" />
            BD Activa
          </span>
        </div>

        {(apiError || validationError) && (
          <div className="mb-space-md p-3 rounded-lg bg-error-container text-on-error-container font-body-sm text-body-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0">
              error
            </span>
            <span>{validationError || apiError}</span>
          </div>
        )}

        {/* Acceso rápido por ID o nombre */}
        <form className="flex flex-col sm:flex-row gap-2" onSubmit={handleSubmit}>
          <div className="relative flex items-center flex-1">
            <div className="absolute left-3.5 flex items-center pointer-events-none text-outline">
              <span className="material-symbols-outlined text-[20px]">badge</span>
            </div>
            <input
              id="employee-id"
              name="employee-id"
              type="text"
              autoFocus
              value={employeeInput}
              onChange={(e) => {
                setEmployeeInput(e.target.value);
                setValidationError('');
              }}
              placeholder="Escribe tu ID (ej. 1) o nombre..."
              className="w-full h-11 pl-11 pr-4 bg-surface-container-low/60 text-on-surface placeholder:text-outline font-body-md text-body-md rounded-xl shadow-sm outline-none transition-all duration-200 focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary-container"
            />
          </div>

          <button
            type="submit"
            disabled={status !== 'idle' || loadingEmployees || Boolean(apiError)}
            className={`h-11 px-5 text-on-primary font-label-lg text-label-lg font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 shrink-0 ${
              status === 'success'
                ? 'bg-secondary cursor-default'
                : status === 'loading' || loadingEmployees || apiError
                  ? 'bg-primary-container opacity-75 cursor-not-allowed'
                  : 'bg-primary-container hover:bg-primary cursor-pointer'
            }`}
          >
            <span>
              {status === 'success'
                ? 'Listo'
                : status === 'loading'
                  ? 'Entrando...'
                  : 'Ingresar'}
            </span>
            <span
              className={`material-symbols-outlined text-[18px] ${
                status === 'loading' ? 'animate-spin' : ''
              }`}
            >
              {status === 'loading'
                ? 'sync'
                : status === 'success'
                  ? 'check_circle'
                  : 'arrow_forward'}
            </span>
          </button>
        </form>

        {/* Separador */}
        <div className="flex items-center gap-3 my-space-md">
          <div className="h-[1px] flex-1 bg-surface-container-high" />
          <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
            O selecciona tu perfil
          </span>
          <div className="h-[1px] flex-1 bg-surface-container-high" />
        </div>

        {/* Tarjetas de perfiles */}
        {loadingEmployees ? (
          <div className="py-8 text-center text-on-surface-variant font-body-md">
            Cargando empleados desde MySQL...
          </div>
        ) : employees.length === 0 ? (
          <div className="py-6 text-center text-on-surface-variant font-body-md">
            No hay empleados registrados en la base de datos.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {employees.map((emp) => {
              const isAlmacen = emp.puesto === 'Almacen';
              const isSelected = selectedId === emp.id_empleado;

              return (
                <button
                  key={emp.id_empleado}
                  type="button"
                  disabled={status !== 'idle'}
                  onClick={() => startLogin(emp)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer disabled:cursor-not-allowed ${
                    isSelected
                      ? 'border-primary bg-primary-fixed/40 shadow-sm'
                      : 'border-surface-container-high bg-surface-container-low/40 hover:bg-surface-container-low hover:border-primary/40 hover:shadow-sm'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-headline-sm text-label-lg font-bold shrink-0 ${
                      isAlmacen
                        ? 'bg-secondary-fixed text-on-secondary-fixed'
                        : 'bg-primary-fixed text-on-primary-fixed'
                    }`}
                  >
                    {getInitials(emp.nombre_empleado)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-label-lg text-label-lg font-semibold text-on-surface truncate">
                      {emp.nombre_empleado}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-code-num text-label-sm text-outline">
                        ID #{emp.id_empleado}
                      </span>
                      <span className="text-outline">•</span>
                      <span
                        className={`font-label-sm text-label-sm font-semibold ${
                          isAlmacen ? 'text-secondary' : 'text-primary'
                        }`}
                      >
                        {isAlmacen ? 'Almacén' : 'Vendedor'}
                      </span>
                    </div>
                  </div>

                  <span className="material-symbols-outlined text-[18px] text-outline shrink-0">
                    {isSelected && status === 'success'
                      ? 'check_circle'
                      : 'chevron_right'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-space-md flex flex-col items-center gap-3 max-w-[420px] px-space-sm">
        <button
          type="button"
          onClick={() => {
            setAdminPassword('');
            setAdminError('');
            setShowAdminModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-md text-label-md font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">
            admin_panel_settings
          </span>
          <span>Acceso Dueño / Administrador</span>
        </button>

        <p className="font-body-sm text-body-sm text-on-surface-variant flex items-center justify-center gap-1.5 leading-relaxed text-center">
          <span className="material-symbols-outlined text-[16px] text-tertiary">
            info
          </span>
          Acceso rápido sin contraseña para empleados. El panel de dueño requiere contraseña.
        </p>
      </div>

      <Modal
        isOpen={showAdminModal}
        onClose={() => setShowAdminModal(false)}
        title="Acceso Dueño / Administrador"
        icon="admin_panel_settings"
      >
        <form onSubmit={handleAdminSubmit} className="flex flex-col gap-space-md">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Ingresa la contraseña de administrador para acceder a todos los reportes y gestión de empleados.
          </p>

          {adminError && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container font-body-sm text-body-sm">
              {adminError}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-password"
              className="font-label-md text-label-md text-on-surface font-semibold"
            >
              Contraseña de Administrador *
            </label>
            <input
              id="admin-password"
              type="password"
              autoFocus
              required
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAdminModal(false)}
              className="px-space-md py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-lg text-label-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={adminLoading}
              className="px-space-md py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold cursor-pointer disabled:opacity-50"
            >
              {adminLoading ? 'Verificando...' : 'Ingresar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
