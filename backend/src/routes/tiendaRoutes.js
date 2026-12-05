import { Router } from 'express';
import { tiendaController } from '../controllers/tiendaController.js';

const router = Router();

router.get('/health', tiendaController.health);
router.get('/empleados', tiendaController.getEmpleados);
router.post('/empleados', tiendaController.createEmpleado);
router.put('/empleados/:id', tiendaController.updateEmpleado);
router.post('/auth/admin', tiendaController.loginAdmin);
router.get('/clientes', tiendaController.getClientes);
router.get('/proveedores', tiendaController.getProveedores);
router.get('/productos', tiendaController.getProductos);
router.get('/inventario', tiendaController.getInventario);
router.delete('/inventario/:id', tiendaController.deleteInventario);
router.get('/ventas', tiendaController.getVentas);
router.get('/ventas/:id', tiendaController.getVentaById);
router.post('/ventas', tiendaController.createVenta);
router.get('/compras', tiendaController.getCompras);
router.get('/compras/:id', tiendaController.getCompraById);
router.post('/compras', tiendaController.createCompra);
router.get('/reportes/resumen', tiendaController.getReportesResumen);
router.get('/reportes/compras-proveedor', tiendaController.getComprasPorProveedor);
router.get('/cortes-caja', tiendaController.getCortesCaja);
router.get('/cortes-caja/preview', tiendaController.previewCorteCaja);
router.post('/cortes-caja', tiendaController.createCorteCaja);

export default router;
