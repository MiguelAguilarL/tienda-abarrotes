import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

/**
 * Layout principal para módulos con barra lateral desplegable y cabecera fija responsive.
 */
export default function DashboardLayout({
  variant = 'warehouse',
  employeeName = 'Juan Pérez',
  employeeRole = 'Encargado de Almacén',
  children,
}) {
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
    </div>
  );
}
