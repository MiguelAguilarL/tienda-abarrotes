import { Navigate } from 'react-router-dom';
import { getSessionEmployee } from '../../services/api';

function getDefaultRouteForRole(puesto) {
  if (puesto === 'Admin') return '/reportes';
  return puesto === 'Almacen' ? '/compra' : '/venta';
}

/**
 * Protege una ruta verificando sesión activa y que el puesto del empleado
 * tenga permiso para acceder a la sección solicitada.
 */
export default function RoleRoute({ allowedRoles, children }) {
  const employee = getSessionEmployee();

  if (!employee) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(employee.puesto)) {
    return <Navigate to={getDefaultRouteForRole(employee.puesto)} replace />;
  }

  return children;
}
