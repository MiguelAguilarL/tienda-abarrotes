import { useCallback, useEffect, useState } from 'react';
import Modal from '../../components/common/Modal';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getSessionEmployee, tiendaApi } from '../../services/api';

/**
 * Pantalla de Gestión de Empleados (/empleados) exclusiva para el Dueño / Administrador.
 * Permite listar, crear y modificar empleados (sin eliminación para preservar integridad referencial).
 */
export default function EmpleadosPage() {
  const sessionEmp = getSessionEmployee();
  const employeeName = sessionEmp?.nombre_empleado || 'Dueño del Negocio';
  const employeeRole = 'Dueño / Administrador';

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [nombre, setNombre] = useState('');
  const [puesto, setPuesto] = useState('Vendedor');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadEmployees = useCallback(() => {
    setLoading(true);
    setError('');
    tiendaApi
      .getEmpleados()
      .then((data) => setEmployees(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    tiendaApi
      .getEmpleados()
      .then((data) => {
        if (active) setEmployees(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setNombre('');
    setPuesto('Vendedor');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (emp) => {
    setEditingEmployee(emp);
    setNombre(emp.nombre_empleado);
    setPuesto(emp.puesto);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    const trimmed = nombre.trim();
    if (trimmed.length < 2) {
      setFormError('El nombre del empleado debe tener al menos 2 caracteres.');
      return;
    }

    setSaving(true);
    try {
      if (editingEmployee) {
        await tiendaApi.updateEmpleado(editingEmployee.id_empleado, {
          nombre_empleado: trimmed,
          puesto,
        });
      } else {
        await tiendaApi.createEmpleado({
          nombre_empleado: trimmed,
          puesto,
        });
      }
      setModalOpen(false);
      loadEmployees();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const vendedoresCount = employees.filter((e) => e.puesto === 'Vendedor').length;
  const almacenCount = employees.filter((e) => e.puesto === 'Almacen').length;

  return (
    <DashboardLayout
      variant="admin"
      employeeName={employeeName}
      employeeRole={employeeRole}
    >
      <div className="py-space-lg flex flex-col w-full gap-space-lg max-w-6xl mx-auto">
        {/* Encabezado */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-space-md">
          <div>
            <div className="flex items-center gap-space-xs text-outline mb-1">
              <span className="font-label-sm text-label-sm uppercase tracking-wider">
                Panel de Dueño
              </span>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="font-label-sm text-label-sm text-primary font-bold uppercase tracking-wider">
                Personal
              </span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
              Gestión de Empleados
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Registra nuevos colaboradores y actualiza sus datos o puesto asignado en MySQL.
            </p>
          </div>

          <div className="flex items-center gap-space-sm w-full md:w-auto">
            <button
              type="button"
              onClick={openCreateModal}
              className="w-full md:w-auto inline-flex items-center justify-center gap-space-xs px-space-md py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold shadow-sm transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                person_add
              </span>
              <span>Nuevo Empleado</span>
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <span className="font-label-md text-label-md text-on-surface-variant block">
              Total de Empleados
            </span>
            <span className="font-headline-lg text-headline-lg text-primary font-bold mt-1 block">
              {employees.length}
            </span>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <span className="font-label-md text-label-md text-on-surface-variant block">
              Vendedores (POS)
            </span>
            <span className="font-headline-lg text-headline-lg text-on-surface font-bold mt-1 block">
              {vendedoresCount}
            </span>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <span className="font-label-md text-label-md text-on-surface-variant block">
              Encargados de Almacén
            </span>
            <span className="font-headline-lg text-headline-lg text-secondary font-bold mt-1 block">
              {almacenCount}
            </span>
          </div>
        </div>

        {error && (
          <div className="p-space-md rounded-xl bg-error-container text-on-error-container font-body-md">
            Error al consultar empleados: {error}
          </div>
        )}

        {/* Tabla de Empleados */}
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low text-outline font-label-sm text-label-sm uppercase tracking-wider select-none">
                  <th className="py-3.5 px-space-md font-semibold">ID</th>
                  <th className="py-3.5 px-space-md font-semibold">Nombre del Empleado</th>
                  <th className="py-3.5 px-space-md font-semibold text-center">Puesto</th>
                  <th className="py-3.5 px-space-md font-semibold text-center w-36">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container text-on-surface font-body-md text-body-md">
                {loading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-space-md text-center text-on-surface-variant"
                    >
                      Cargando empleados desde MySQL...
                    </td>
                  </tr>
                ) : employees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-10 px-space-md text-center text-on-surface-variant"
                    >
                      No hay empleados registrados.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => {
                    const isAlmacen = emp.puesto === 'Almacen';
                    return (
                      <tr
                        key={emp.id_empleado}
                        className="hover:bg-surface-container-low/70 transition-colors"
                      >
                        <td className="py-3.5 px-space-md font-code-num font-bold text-primary">
                          #{emp.id_empleado}
                        </td>
                        <td className="py-3.5 px-space-md font-semibold">
                          {emp.nombre_empleado}
                        </td>
                        <td className="py-3.5 px-space-md text-center">
                          <span
                            className={`inline-flex items-center px-3 py-0.5 rounded-full font-label-sm text-label-sm font-bold ${
                              isAlmacen
                                ? 'bg-secondary-fixed text-on-secondary-fixed'
                                : 'bg-primary-fixed text-on-primary-fixed'
                            }`}
                          >
                            {isAlmacen ? 'Almacén' : 'Vendedor'}
                          </span>
                        </td>
                        <td className="py-3.5 px-space-md text-center">
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container hover:bg-primary hover:text-on-primary text-primary font-label-md text-label-md font-semibold transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              edit
                            </span>
                            <span>Editar</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Crear / Editar Empleado */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEmployee ? `Editar Empleado #${editingEmployee.id_empleado}` : 'Registrar Nuevo Empleado'}
        icon={editingEmployee ? 'edit' : 'person_add'}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-space-md">
          {formError && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container font-body-sm text-body-sm">
              {formError}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="emp-name"
              className="font-label-md text-label-md text-on-surface font-semibold"
            >
              Nombre Completo *
            </label>
            <input
              id="emp-name"
              type="text"
              required
              autoFocus
              maxLength={100}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. María González"
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="emp-role"
              className="font-label-md text-label-md text-on-surface font-semibold"
            >
              Puesto Asignado *
            </label>
            <select
              id="emp-role"
              value={puesto}
              onChange={(e) => setPuesto(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container cursor-pointer"
            >
              <option value="Vendedor">Vendedor (Punto de Venta)</option>
              <option value="Almacen">Almacén (Compras e Inventario)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-space-md py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-lg text-label-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-space-md py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving
                ? 'Guardando...'
                : editingEmployee
                  ? 'Guardar Cambios'
                  : 'Crear Empleado'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
