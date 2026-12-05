const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const SESSION_KEY = 'tienda_empleado_activo';
const SHIFT_KEY = 'tienda_turno_caja_activo';

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    throw new Error(
      payload.error || `Error HTTP ${response.status} al consultar ${endpoint}`,
    );
  }

  return payload.data;
}

export const tiendaApi = {
  getEmpleados: () => apiRequest('/empleados'),
  createEmpleado: (body) =>
    apiRequest('/empleados', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateEmpleado: (id, body) =>
    apiRequest(`/empleados/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  loginAdmin: (password) =>
    apiRequest('/auth/admin', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  getClientes: () => apiRequest('/clientes'),
  getProveedores: () => apiRequest('/proveedores'),
  getProductos: () => apiRequest('/productos'),
  getInventario: (estado = 'all') =>
    apiRequest(
      estado && estado !== 'all'
        ? `/inventario?estado=${encodeURIComponent(estado)}`
        : '/inventario',
    ),
  deleteInventario: (id) =>
    apiRequest(`/inventario/${id}`, {
      method: 'DELETE',
    }),
  getVentas: () => apiRequest('/ventas'),
  getVentaById: (id) => apiRequest(`/ventas/${id}`),
  createVenta: (body) =>
    apiRequest('/ventas', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getCompras: () => apiRequest('/compras'),
  getCompraById: (id) => apiRequest(`/compras/${id}`),
  createCompra: (body) =>
    apiRequest('/compras', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getReportesResumen: () => apiRequest('/reportes/resumen'),
  getComprasPorProveedor: ({ id_proveedor, mes, anio }) =>
    apiRequest(
      `/reportes/compras-proveedor?id_proveedor=${encodeURIComponent(id_proveedor)}&mes=${encodeURIComponent(mes)}&anio=${encodeURIComponent(anio)}`,
    ),
  getCortesCaja: () => apiRequest('/cortes-caja'),
  previewCorteCaja: ({ id_empleado, f_inicio, monto_inicial }) =>
    apiRequest(
      `/cortes-caja/preview?id_empleado=${encodeURIComponent(id_empleado)}&f_inicio=${encodeURIComponent(f_inicio)}&monto_inicial=${encodeURIComponent(monto_inicial)}`,
    ),
  createCorteCaja: (body) =>
    apiRequest('/cortes-caja', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export function getSessionEmployee() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSessionEmployee(empleado) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(empleado));
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

export function clearSessionEmployee() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignorar
  }
}

export function getActiveCashShift(idEmpleado) {
  try {
    const raw = localStorage.getItem(SHIFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Number(parsed.id_empleado) !== Number(idEmpleado)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setActiveCashShift(shift) {
  try {
    localStorage.setItem(SHIFT_KEY, JSON.stringify(shift));
  } catch {
    // Ignorar
  }
}

export function clearActiveCashShift() {
  try {
    localStorage.removeItem(SHIFT_KEY);
  } catch {
    // Ignorar
  }
}
