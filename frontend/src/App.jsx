import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import RoleRoute from './components/common/RoleRoute';
import CompraPage from './pages/compra/CompraPage';
import EmpleadosPage from './pages/empleados/EmpleadosPage';
import InventarioPage from './pages/inventario/InventarioPage';
import LoginPage from './pages/login/LoginPage';
import ReportesPage from './pages/reportes/ReportesPage';
import VentaPage from './pages/venta/VentaPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/venta"
          element={
            <RoleRoute allowedRoles={['Vendedor']}>
              <VentaPage />
            </RoleRoute>
          }
        />
        <Route
          path="/compra"
          element={
            <RoleRoute allowedRoles={['Almacen']}>
              <CompraPage />
            </RoleRoute>
          }
        />
        <Route
          path="/inventario"
          element={
            <RoleRoute allowedRoles={['Almacen']}>
              <InventarioPage />
            </RoleRoute>
          }
        />
        <Route
          path="/reportes"
          element={
            <RoleRoute allowedRoles={['Vendedor', 'Almacen', 'Admin']}>
              <ReportesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/empleados"
          element={
            <RoleRoute allowedRoles={['Admin']}>
              <EmpleadosPage />
            </RoleRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
