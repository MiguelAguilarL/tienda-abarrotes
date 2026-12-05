import { useState } from 'react';
import PurchaseTicketModal from '../../components/common/PurchaseTicketModal';
import PurchaseHeaderForm from '../../components/compra/PurchaseHeaderForm';
import PurchaseItemsTable from '../../components/compra/PurchaseItemsTable';
import PurchaseSummary from '../../components/compra/PurchaseSummary';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { usePurchaseOrder } from '../../hooks/usePurchaseOrder';
import { getSessionEmployee, tiendaApi } from '../../services/api';

/**
 * Pantalla de Registro de Compras a Proveedores (/compra) conectada a MySQL.
 */
export default function CompraPage() {
  const order = usePurchaseOrder();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [issuedTicket, setIssuedTicket] = useState(null);

  const sessionEmp = getSessionEmployee();
  const employee = sessionEmp || {
    id_empleado: 2,
    nombre_empleado: 'Juan Pérez',
    puesto: 'Almacen',
  };
  const employeeRole =
    employee.puesto === 'Almacen' ? 'Encargado de Almacén' : employee.puesto;
  const employeeLabel = `${employee.nombre_empleado} (ID: ${employee.id_empleado})`;

  const handleRegisterPurchase = async () => {
    if (submitting || order.items.length === 0) return;
    setSubmitError('');

    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const minExp = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const maxDate = new Date(today);
    maxDate.setFullYear(maxDate.getFullYear() + 3);
    const maxExp = `${maxDate.getFullYear()}-${pad(maxDate.getMonth() + 1)}-${pad(maxDate.getDate())}`;

    const invalidRow = order.items.find(
      (row) => !row.f_caducidad || row.f_caducidad < minExp || row.f_caducidad > maxExp,
    );
    if (invalidRow) {
      setSubmitError(
        `La fecha de caducidad debe estar entre ${minExp} y ${maxExp} (máximo 3 años a partir de hoy).`,
      );
      return;
    }

    setSubmitting(true);

    try {
      const created = await tiendaApi.createCompra({
        id_proveedor: order.providerId,
        id_empleado: employee.id_empleado,
        fecha_compra: new Date().toISOString().split('T')[0],
        items: order.items.map((row) => ({
          id_producto: row.id_producto,
          cantidad_compra: row.cantidad_compra,
          costo: row.costo,
          f_caducidad: row.f_caducidad,
        })),
      });

      order.resetOrder();
      setIssuedTicket(created);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      variant="warehouse"
      employeeName={employee.nombre_empleado}
      employeeRole={employeeRole}
    >
      <div className="py-space-lg flex flex-col gap-space-lg w-full max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm flex-wrap">
              <h1 className="font-headline-lg text-headline-lg text-on-surface">
                Nueva Orden de Compra
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md">
                <span className="material-symbols-outlined text-[15px]">
                  database
                </span>
                Conectado a MySQL
              </span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Registro de entrada de mercancía a inventario y recepción de proveedores
            </p>
          </div>
        </div>

        {(order.error || submitError) && (
          <div className="p-space-md rounded-xl bg-error-container text-on-error-container font-body-md flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">error</span>
            <span>{submitError || order.error}</span>
          </div>
        )}

        {order.loading ? (
          <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center text-on-surface-variant">
            Cargando proveedores y productos desde la base de datos...
          </div>
        ) : (
          <>
            <PurchaseHeaderForm
              providers={order.providers}
              providerId={order.providerId}
              onProviderChange={order.setProviderId}
              employeeLabel={employeeLabel}
              purchaseDate={order.purchaseDate}
            />

            <PurchaseItemsTable
              products={order.products}
              items={order.items}
              onProductChange={order.updateItemProduct}
              onQtyChange={order.updateItemQty}
              onCostChange={order.updateItemCost}
              onExpirationChange={order.updateItemExpiration}
              onAddRow={order.addRow}
              onRemoveRow={order.removeRow}
            />

            <PurchaseSummary
              notes={order.notes}
              onNotesChange={order.setNotes}
              summary={order.summary}
              onCancel={order.resetOrder}
              onRegister={handleRegisterPurchase}
            />
          </>
        )}
      </div>

      <PurchaseTicketModal
        purchase={issuedTicket}
        onClose={() => setIssuedTicket(null)}
      />
    </DashboardLayout>
  );
}
