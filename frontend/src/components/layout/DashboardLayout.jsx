import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import Modal from '../common/Modal';

/**
 * Layout principal para módulos con barra lateral desplegable y cabecera fija responsive.
 */
export default function DashboardLayout({
  variant = 'warehouse',
  employeeName = 'Juan Pérez',
  employeeRole = 'Encargado de Almacén',
  children,
}) {
  const [infoModal, setInfoModal] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isSidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  return (
    <div className="bg-surface font-body-md text-on-surface min-h-screen overflow-x-hidden">
      <Sidebar
        variant={variant}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onUnavailableClick={(mod) => {
          setIsSidebarOpen(false);
          setInfoModal(mod);
        }}
      />
      <div className="w-full min-w-0">
        <Header
          variant={variant}
          employeeName={employeeName}
          employeeRole={employeeRole}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        />
        <main className="w-full pt-16 bg-surface min-h-screen px-3 sm:px-space-md lg:px-space-lg">
          {children}
        </main>
      </div>

      <Modal
        isOpen={Boolean(infoModal)}
        onClose={() => setInfoModal(null)}
        title={`Módulo de ${infoModal}`}
        icon="construction"
      >
        <p className="font-body-md text-body-md text-on-surface-variant mb-space-md">
          El módulo de <strong>{infoModal}</strong> está en preparación y se habilitará en una fase posterior cuando se conecte con la base de datos.
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setInfoModal(null)}
            className="px-space-md py-2 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg hover:bg-primary transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </Modal>
    </div>
  );
}
