import { useEffect, useState } from 'react';

/**
 * Cabecera fija superior responsive con botón para desplegar la barra lateral,
 * estado en línea, reloj en vivo y perfil del empleado.
 */
export default function Header({
  variant = 'warehouse',
  employeeName,
  employeeRole,
  isSidebarOpen = false,
  onToggleSidebar,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeFormatted = now.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const dateFormatted = now.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const isPos = variant === 'pos';

  return (
    <header
      className={`fixed top-0 left-0 right-0 h-16 z-30 flex items-center justify-between gap-space-sm px-3 sm:px-space-md lg:px-space-lg shadow-[0_1px_8px_rgba(0,0,0,0.04)] ${
        isPos
          ? 'bg-surface-container-lowest'
          : 'bg-surface-container-lowest/90 backdrop-blur-xl'
      }`}
    >
      <div className="flex items-center gap-2.5 sm:gap-space-md min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
          aria-expanded={isSidebarOpen}
          className="w-10 h-10 rounded-xl flex items-center justify-center bg-surface-container-low hover:bg-surface-container-high text-on-surface transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[22px]">
            {isSidebarOpen ? 'menu_open' : 'menu'}
          </span>
        </button>

        {isPos ? (
          <div className="flex items-center gap-space-sm sm:gap-space-lg min-w-0">
            <div className="flex items-center gap-space-xs sm:gap-space-sm shrink-0">
              <span className="material-symbols-outlined text-secondary text-[22px]">
                check_circle
              </span>
              <span className="font-label-md text-label-md text-on-surface whitespace-nowrap">
                Caja en Línea
              </span>
            </div>
            <div className="h-6 w-[1px] bg-outline-variant hidden md:block" />
            <div className="hidden md:flex items-center gap-space-xs text-on-surface-variant min-w-0">
              <span className="material-symbols-outlined text-[18px] shrink-0">
                schedule
              </span>
              <span className="font-code-num text-code-num text-on-surface">
                {timeFormatted}
              </span>
              <span className="font-body-sm text-body-sm text-outline mx-1">•</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant capitalize truncate">
                {dateFormatted}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col min-w-0">
            <span className="font-headline-sm text-body-lg sm:text-headline-sm text-on-surface font-bold truncate">
              TiendaAbarrotes Almacén &amp; Administración
            </span>
            <div className="hidden sm:flex items-center gap-space-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[14px]">schedule</span>
              <span className="font-body-sm text-body-sm capitalize truncate">
                {dateFormatted} | {timeFormatted}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-space-sm sm:gap-space-md shrink-0">
        <div className="hidden sm:flex flex-col text-right">
          <span className="font-label-lg text-label-lg text-on-surface font-semibold leading-tight">
            {employeeName}
          </span>
          <span
            className={`block leading-tight ${
              isPos
                ? 'font-label-sm text-label-sm text-primary'
                : 'font-body-sm text-body-sm text-on-surface-variant'
            }`}
          >
            {employeeRole}
          </span>
        </div>
        <div
          className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shrink-0"
          title={`${employeeName} (${employeeRole})`}
        >
          <span className="material-symbols-outlined text-on-primary text-[18px]">
            person
          </span>
        </div>
      </div>
    </header>
  );
}
