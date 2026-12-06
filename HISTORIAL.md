# Registro Histórico de Cambios del Proyecto

Este archivo documenta en orden cronológico inverso todos los cambios, decisiones técnicas, adiciones de funcionalidades y modificaciones estructurales realizadas en el proyecto. Su objetivo es garantizar la continuidad del contexto técnico sin importar cambios de sesión o agente.

---

## [Precio de Venta con +20% sobre `p_actual` (Costo Base)] - 2026-12-05

### Cambios Realizados
- **Compras (`usePurchaseOrder.js`)**: Se mantiene `producto.p_actual` como costo unitario por defecto al registrar compras.
- **Ventas (`backend/src/models/tiendaModel.js`, `frontend/src/hooks/usePosCart.js`, `frontend/src/components/venta/ProductCatalogTable.jsx`)**:
  - El precio de venta unitario (`d_venta.p_unitario`) ahora se calcula automáticamente como `p_actual * 1.20` (redondeado a 2 decimales) tanto en el catálogo y ticket del POS como al insertar la venta en MySQL.

### Verificación
- Backend: `node --check` aprobado.
- Frontend: `pnpm --dir frontend run lint` y `pnpm --dir frontend run build` aprobados sin errores.

---

## [Eliminación Real de Lotes en Inventario] - 2026-12-05

### Cambios Realizados
- **Backend (`backend/`)**: Se agregó el endpoint `DELETE /api/inventario/:id` (`tiendaModel.js`, `tiendaService.js`, `tiendaController.js`, `tiendaRoutes.js`) para eliminar lotes directamente en MySQL (`DELETE FROM inventario WHERE id_inventario = ?`).
- **Frontend (`frontend/`)**:
  - `InventoryTable.jsx`: se eliminó el botón de modificar (`edit`) y se conectó el botón de eliminar (`delete`) al flujo real.
  - `InventarioPage.jsx` y `services/api.js`: se agregó `deleteInventario(id)` y modal de confirmación que elimina el lote en MySQL y recarga la tabla.

### Verificación
- Backend: `node --check` aprobado.
- Frontend: `pnpm --dir frontend run lint` y `pnpm --dir frontend run build` aprobados sin errores.

---

## [Panel de Dueño / Administrador (Reportes Globales + Gestión de Empleados)] - 2026-12-05

### Cambios Realizados
- **Backend (`backend/`)**:
  - `POST /api/auth/admin`: autenticación del Dueño con contraseña (`process.env.ADMIN_PASSWORD || '12345678'`), retornando sesión con `puesto: 'Admin'` sin modificar el `ENUM` de MySQL.
  - `POST /api/empleados` y `PUT /api/empleados/:id`: alta y edición de empleados (`nombre_empleado`, `puesto` en `'Vendedor'` | `'Almacen'`), omitiendo eliminación para preservar la integridad referencial (`ON DELETE RESTRICT`).
- **Frontend (`frontend/`)**:
  - `LoginCard.jsx` y `LoginPage.jsx`: botón **Acceso Dueño / Administrador** con modal de contraseña que redirige a `/reportes`.
  - `RoleRoute.jsx`, `Sidebar.jsx`, `DashboardLayout.jsx` y `App.jsx`: soporte para rol `Admin` con enlaces **Reportes Globales** (`/reportes`) y **Empleados** (`/empleados`), y eliminación de la sección **Ajustes** de la sidebar.
  - `EmpleadosPage.jsx`: nueva pantalla para el Dueño con tabla de personal, KPIs por puesto y modal para crear y editar empleados.
  - `ReportesPage.jsx`: vista global para `Admin` mostrando simultáneamente **Ventas**, **Compras**, **Cortes de Caja** y **Estadísticas** completas (ventas + compras).

### Verificación
- Backend: `node --check` aprobado en todos los archivos modificados.
- Frontend: `pnpm --dir frontend run lint` y `pnpm --dir frontend run build` aprobados sin errores.

---

## [Ajustes en Encabezado de Compras] - 2026-12-05

### Cambios Realizados
- **`frontend/src/components/compra/PurchaseHeaderForm.jsx` y `frontend/src/pages/compra/CompraPage.jsx`**:
  - La **Fecha de Recepción** ahora es automática (solo lectura) y se envía siempre con la fecha actual del día al registrar la compra.
  - Se eliminó el campo **N° Factura / Remisión**, se ajustó la cuadrícula del encabezado a 3 columnas (`md:grid-cols-3`), se eliminó el cálculo y despliegue del **IVA (16%)** (`total = subtotal`) y se validó la **fecha de caducidad** en compras (frontend y backend) para aceptar únicamente fechas entre la fecha actual y 3 años después.

### Verificación
- Frontend: `pnpm --dir frontend run lint` y `pnpm --dir frontend run build` aprobados sin errores.

---

## [Acceso Rápido de Empleados sin Contraseña (ID + Tarjetas)] - 2026-12-05

### Cambios Realizados
- **`frontend/src/components/login/LoginCard.jsx`**:
  - Se eliminó el campo de contraseña para alinearse al esquema real de `empleado` (`id_empleado`, `nombre_empleado`, `puesto`).
  - Se implementó el acceso híbrido: campo rápido por ID o nombre (`Enter` para ingresar) + grid responsive de tarjetas clicables de todos los empleados cargados desde `GET /api/empleados`, con iniciales, `id_empleado`, puesto y redirección automática a `/venta` (Vendedor) o `/compra` (Almacén).

### Verificación
- Frontend: `pnpm --dir frontend run lint` y `pnpm --dir frontend run build` aprobados sin errores.

---

## [Módulo de Corte de Caja con Arqueo Físico y Diferencia] - 2026-12-05

### Cambios Realizados
- **Backend (`backend/`) sin modificar MySQL (`references/bd/estructura.sql`)**:
  - `backend/src/db/cortesArqueoStore.js`: Almacenamiento complementario en `backend/data/cortes_arqueo.json` indexado por `id_corte_caja` para persistir `retiros_efectivo`, `conteo_fisico`, `efectivo_esperado`, `diferencia`, `estado_diferencia` y `observaciones` sin alterar las tablas SQL.
  - `backend/src/models/tiendaModel.js`, `tiendaService.js`, `tiendaController.js` y `tiendaRoutes.js`:
    - `GET /api/cortes-caja`: Historial de cortes cruzando `corte_caja`, `empleado`, `venta` y `d_venta` (calcula `total_efectivo`, `total_tarjeta`, `total_ventas` y `num_ventas`) combinado con los datos de arqueo.
    - `GET /api/cortes-caja/preview`: Resumen en vivo del turno actual antes de cerrar caja.
    - `POST /api/cortes-caja`: Valida `monto_inicial >= 0`, `retiros_efectivo >= 0` y `conteo_fisico` obligatorio, inserta en `corte_caja`, calcula `efectivo_esperado = monto_inicial + total_efectivo - retiros_efectivo` y `diferencia = conteo_fisico - efectivo_esperado` (`Sobrante`, `Faltante` o `Cuadrado`).
- **Frontend (`frontend/`)**:
  - `frontend/src/services/api.js`: Métodos `getCortesCaja()`, `previewCorteCaja()`, `createCorteCaja()` y manejo del turno activo en `localStorage` por empleado.
  - `frontend/src/components/venta/CashCutModal.jsx`: Modal de apertura de turno (Fondo Inicial) y cierre de caja con cálculo obligatorio en tiempo real, captura de retiros, conteo físico obligatorio y diferencia automática.
  - `frontend/src/components/common/CashCutTicketModal.jsx`: Ticket/resumen reutilizable de Corte de Caja.
  - `frontend/src/pages/venta/VentaPage.jsx`: Barra de estado de turno activo, bloqueo obligatorio de ventas (agregar productos y cobro/atajos) si no hay turno abierto, y validación de fondo inicial entre `$0.00` y `$2,000.00 MXN` tanto en frontend (`CashCutModal.jsx`) como en backend (`tiendaService.js`).
  - `frontend/src/pages/reportes/ReportesPage.jsx`: Nueva pestaña **Cortes** para el rol `Vendedor` con tabla histórica y apertura de `CashCutTicketModal` al hacer clic en cualquier corte.

### Verificación
- Backend: `node --check` aprobado en todos los archivos modificados.
- Frontend: `pnpm --dir frontend run lint` (0 errores) y `pnpm --dir frontend run build` (`56` módulos compilados en `534ms`).

---

## [Sidebar Desplegable y Diseño Responsive] - 2026-12-05

### Cambios Realizados
- **Barra Lateral Desplegable (`frontend/src/components/layout/Sidebar.jsx`, `DashboardLayout.jsx`, `Header.jsx`)**:
  - Se convirtió la `Sidebar` en un drawer desplegable (`-translate-x-full` / `translate-x-0` con transición suave) en lugar de permanecer fija.
  - Se agregó un botón hamburguesa (`menu` / `menu_open`) en `Header.jsx` para abrir y cerrar el menú, backdrop semitransparente clicable, botón de cierre (`close`) en la sidebar, cierre automático al seleccionar una ruta y soporte para cerrar con la tecla `Escape`.
  - Se eliminó el margen fijo `pl-64` en `DashboardLayout.jsx` y `left-64` en `Header.jsx` para aprovechar todo el ancho disponible de forma fluida.
- **Mejoras Responsive en Módulos (`frontend/src/components/` y `frontend/src/pages/`)**:
  - `DashboardLayout.jsx` y `Header.jsx`: Padding horizontal adaptable (`px-3 sm:px-space-md lg:px-space-lg`), `overflow-x-hidden` y truncado de títulos en móviles.
  - `TicketSummary.jsx`, `ProductCatalogTable.jsx` y `CatalogSearch.jsx`: `lg:sticky lg:top-20`, botones de cobro `grid-cols-1 sm:grid-cols-2` y footer de tabla adaptable en móvil.
  - `PurchaseHeaderForm.jsx` y `PurchaseSummary.jsx`: Padding, encabezados, total y botones adaptables en pantallas pequeñas.
  - `InventoryFilters.jsx`, `InventarioPage.jsx` y `ReportesPage.jsx`: Filtros, botones de acción, pestañas y badges con ajuste fluido para móviles y tablets.

### Verificación
- Frontend: `pnpm --dir frontend run lint` (0 errores) y `pnpm --dir frontend run build` (54 módulos compilados en `467ms`).

---

## [Script SQL de Triggers FIFO para Inventario] - 2026-12-02

### Cambios Realizados
- **`references/bd/triggers.sql`**: Se elaboró el script de triggers MySQL alineado a `references/bd/estructura.sql`:
  - `trg_d_compra_aumentar_inventario` (`AFTER INSERT ON d_compra`): crea automáticamente un nuevo lote en `inventario` usando `compra.fecha_compra` como `f_entrada`, respetando `@f_caducidad_lote` si se define en sesión o calculando caducidad estimada por categoría.
  - `trg_d_venta_descontar_inventario_fifo` (`AFTER INSERT ON d_venta`): valida stock disponible (`SIGNAL SQLSTATE '45000'`) y descuenta unidades lote por lote en orden **FIFO** (`ORDER BY f_entrada ASC, id_inventario ASC FOR UPDATE`), eliminando los lotes agotados.

---

## [Separación de Secciones y Reportes por Rol (Vendedor vs Almacén)] - 2026-12-02

### Cambios Realizados
- **Protección de Rutas por Rol (`frontend/src/components/common/RoleRoute.jsx`, `frontend/src/App.jsx`)**:
  - Se creó el componente `RoleRoute` para validar sesión activa (`getSessionEmployee()`) y restringir acceso por `puesto`:
    - `Vendedor`: acceso exclusivo a `/venta` y `/reportes` (redirige a `/venta` si intenta abrir `/compra` o `/inventario`).
    - `Almacen`: acceso exclusivo a `/compra`, `/inventario` y `/reportes` (redirige a `/compra` si intenta abrir `/venta`).
    - Sin sesión activa: redirige a `/login`.
- **Navegación Lateral Segmentada (`frontend/src/components/layout/Sidebar.jsx`)**:
  - `POS_LINKS` (Vendedor): únicamente **Punto de Venta** (`/venta`) y **Reportes** (`/reportes`), en línea con `references/ui/venta.html`.
  - `WAREHOUSE_LINKS` (Almacén): únicamente **Compras** (`/compra`), **Inventario** (`/inventario`) y **Reportes** (`/reportes`), en línea con `references/ui/compra.html`.
- **Reportes y Estadísticas Separados por Rol (`frontend/src/pages/reportes/ReportesPage.jsx`, `frontend/src/components/reportes/ReportesEstadisticasTab.jsx`)**:
  - Para **Vendedor**: solo se muestran las pestañas **Ventas** y **Estadísticas** (cliente con más compras, empleado líder del mes y promedio mensual de unidades vendidas por producto); se omite la pestaña/tabla/modal de Compras y las peticiones de compras y proveedores.
  - Para **Almacén**: solo se muestran las pestañas **Compras** y **Estadísticas** (gasto del mes, promedio por compra, gasto histórico total, total gastado por proveedor y detalle de compras por proveedor y mes); se omite la pestaña/tabla/modal de Ventas y las métricas de ventas.

### Verificación
- Frontend: `pnpm --dir frontend run lint` (0 errores) y compilación con Vite (`54` módulos compilados en `344ms`).

---

## [Consultas SQL en Reportes y Filtros de Inventario] - 2026-11-17

### Cambios Realizados
- **Corrección e Implementación de `references/bd/consultas.sql` en Backend (`backend/`)**:
  - Se corrigieron los nombres de tablas a singular (`empleado`, `venta`, `compra`, `proveedor`) y el `JOIN` faltante (`ON p.id_producto = i.id_producto`) en la consulta de caducidades.
  - `GET /api/inventario?estado=critical|expiring|optimal`: Filtros SQL directos para `stock < 10`, próximos a caducar en 7 días (`CURDATE()` a `+8 DAY`) y `stock >= 10`.
  - `GET /api/reportes/resumen`: Consultas 1, 2, 4, 6, 7, 8 y 9 de `consultas.sql` (cliente con más compras, empleado líder del mes, promedio mensual por producto, gasto del mes, total por proveedor, total histórico y promedio por compra).
  - `GET /api/reportes/compras-proveedor`: Consulta 5 parametrizada por `id_proveedor`, `mes` y `anio`.
- **Frontend (`frontend/`)**:
  - `useInventory.js`, `InventoryFilters.jsx` y `services/api.js`: Conexión del filtro de estado de inventario al endpoint SQL con `?estado=...`.
  - `ReportesEstadisticasTab.jsx` y `ReportesPage.jsx`: Nueva pestaña **Estadísticas** en `/reportes` mostrando todas las métricas, tablas comparativas y filtro interactivo de compras por proveedor y mes.

### Verificación
- Backend vs MySQL: `critical=4`, `expiring=2`, `topCliente=Público en General`, `topEmp=Carlos López`, `provCount=4`, `provNov=5`.
- Frontend: `pnpm run lint` (0 errores) y `pnpm run build` (53 módulos compilados en `375ms`).

---

## [Compras Funcionales + Reporte de Compras + FIFO en Inventario] - 2026-11-17

### Cambios Realizados
- **Backend (`backend/`)**:
  - `tiendaModel.js`, `tiendaService.js`, `tiendaController.js`, `tiendaRoutes.js`: Se agregaron los endpoints `GET /api/compras`, `GET /api/compras/:id` y `POST /api/compras`.
  - Transacción atómica en `createCompraTransaction`: inserta en `compra`, `d_compra` y crea automáticamente los nuevos lotes en `inventario` con `f_entrada`, `f_caducidad` y `stock`.
  - **FIFO + Limpieza en Ventas (`createVentaTransaction`)**: Se actualizó el descuento de lotes en `inventario` a orden **FIFO** (`ORDER BY f_entrada ASC, id_inventario ASC`) y se implementó la eliminación automática (`DELETE FROM inventario WHERE id_inventario = ?`) cuando un lote llega a `stock = 0`.
- **Frontend (`frontend/`)**:
  - `services/api.js`: Métodos `getCompras()`, `getCompraById(id)` y `createCompra(body)`.
  - `PurchaseTicketModal.jsx`: Modal reutilizable para mostrar el Ticket de Compra completo.
  - `usePurchaseOrder.js`, `PurchaseItemsTable.jsx` y `CompraPage.jsx`: Campo `F. Caducidad` por partida y registro real en MySQL mediante `POST /api/compras`, mostrando el Ticket de Compra al confirmar.
  - `ReportesPage.jsx`: Se añadieron pestañas para **Ventas** y **Compras**, tabla de compras realizadas y apertura de `PurchaseTicketModal` al hacer clic en cualquier compra.

### Verificación
- Backend vs MySQL: `compras=4`, `compra1_items=3`.
- Frontend: `pnpm run lint` (0 errores) y `pnpm run build` (52 módulos compilados en `430ms`).

---

## [Punto de Venta Funcional + Reportes de Ventas] - 2026-11-16

### Cambios Realizados
- **Backend (`backend/`)**:
  - `tiendaModel.js`, `tiendaService.js`, `tiendaController.js`, `tiendaRoutes.js`: Se agregaron los endpoints `GET /api/clientes`, `GET /api/ventas`, `GET /api/ventas/:id` y `POST /api/ventas`.
  - Transacción atómica en `createVentaTransaction`: resuelve cliente (por defecto, existente o nuevo insertado en `cliente`), valida stock disponible y precios reales de `producto`, inserta en `venta` y `d_venta` y descuenta existencias en `inventario` por orden de caducidad (FEFO).
  - Control anti-duplicados: validación estricta en `tiendaService.js` para rechazar (`400`) cualquier `id_producto` repetido en `d_venta`.
- **Frontend (`frontend/`)**:
  - `services/api.js` y `utils/formatters.js`: Soporte para `POST /api/ventas`, consulta de clientes/ventas y formato de fecha y hora (`formatDateTime`).
  - `CheckoutModal.jsx` y `VentaPage.jsx`: Modal de cobro que solicita información del cliente (por defecto, existente o nuevo), y cuando el pago es en `Efectivo` solicita el monto recibido, calcula el cambio y lo muestra en el ticket emitido.
  - `SaleTicketModal.jsx`: Componente reutilizable para visualizar el ticket completo de una venta (folio, fecha, empleado, cliente, método de pago, partidas, total y efectivo/cambio si aplica).
  - `ReportesPage.jsx`, `Sidebar.jsx` y `App.jsx`: Nueva ruta `/reportes` con tabla de todas las ventas realizadas en MySQL; al hacer clic en cualquier fila se consulta `GET /api/ventas/:id` y se abre el ticket correspondiente.

### Verificación
- Backend vs MySQL: `clientes=5`, `ventas=5`, `ticket1_items=3`, validación anti-duplicados `400`.
- Frontend: `pnpm run lint` (0 errores) y `pnpm run build` (51 módulos compilados en `456ms`).

---

## [Conexión BD MySQL + Backend + Frontend (Solo Lectura)] - 2026-11-16

### Cambios Realizados
- **Backend en Capas (`backend/`)**:
  - `backend/src/db/pool.js`: Pool de conexiones `mysql2/promise` usando variables de `.env`.
  - `backend/src/models/tiendaModel.js`: Consultas SQL preparadas de solo lectura (`checkHealth`, `getEmpleados`, `getProveedores`, `getProductosConStock`, `getInventario`) alineadas a `references/bd/estructura.sql`.
  - `backend/src/services/tiendaService.js`, `backend/src/controllers/tiendaController.js`, `backend/src/routes/tiendaRoutes.js`, `backend/src/middlewares/errorHandler.js` y `backend/index.js`: Endpoints `GET /api/health`, `/api/empleados`, `/api/proveedores`, `/api/productos` y `/api/inventario` con respuestas `{ success, data }` y CORS para `http://localhost:5173`.
  - `backend/package.json`: Scripts `start` y `dev` (`node --watch index.js`).
- **Frontend Conectado a API (`frontend/`)**:
  - `frontend/src/services/api.js` y `frontend/src/utils/formatters.js`: Cliente HTTP centralizado (`tiendaApi`), gestión de sesión de empleado en `sessionStorage` y utilidades de formato.
  - `LoginPage.jsx` / `LoginCard.jsx`: Validación y botones rápidos generados desde `GET /api/empleados`.
  - `VentaPage.jsx` / `usePosCart.js` / `ProductCatalogTable.jsx`: Catálogo y existencias reales desde `GET /api/productos` mostrando `id_producto`, `nombre_producto`, `categoria`, `p_actual` y `stock` tal cual en MySQL.
  - `CompraPage.jsx` / `usePurchaseOrder.js` / `PurchaseHeaderForm.jsx` / `PurchaseItemsTable.jsx`: Proveedores y productos reales desde `GET /api/proveedores` y `GET /api/productos`.
  - `InventarioPage.jsx` / `useInventory.js` / `InventoryTable.jsx`: Lotes reales desde `GET /api/inventario`.
  - Acciones de escritura (`POST`/`PUT`/`DELETE`) deshabilitadas temporalmente con modal informativo de modo solo lectura.

### Verificación
- Backend: Verificado contra MySQL (`health=True`, `empleados=4`, `proveedores=5`, `productos=12`, `inventario=12`).
- Frontend: `pnpm run lint` (0 errores) y `pnpm run build` (292ms, 0 errores).

---

## [Datos de Prueba SQL (Seed)] - 2026-11-16

### Cambios Realizados
- **`references/bd/datos_prueba.sql`**: Se creó el script SQL con registros de prueba para todas las tablas de `references/bd/estructura.sql` (`empleado`, `cliente`, `producto`, `proveedor`, `inventario`, `compra`, `d_compra`, `venta`, `d_venta`, `corte_caja`), respetando tipos, restricciones `CHECK`, `ENUM`, `UNIQUE`, claves foráneas y alineación con los datos mostrados en la UI.

---

## [Implementación Frontend UI con Datos Mock y React Router DOM] - 2026-11-16

### Cambios Realizados
- **Dependencias**: Se instaló `react-router-dom` (`7.18.5`) en `frontend/` mediante `pnpm add react-router-dom`.
- **Estilos y Tipografía (`frontend/index.html`, `frontend/src/index.css`)**:
  - Se configuraron las Google Fonts `Plus Jakarta Sans` y `Material Symbols Outlined`.
  - Se definieron en `@theme` (Tailwind CSS v4) todos los tokens de color Material 3, espaciados y escalas tipográficas de las maquetas en `references/ui/`.
- **Datos Mock (`frontend/src/data/mockData.js`)**:
  - Se crearon datos de prueba en memoria (`MOCK_EMPLEADOS`, `MOCK_PROVEEDORES`, `MOCK_PRODUCTOS`, `INITIAL_INVENTARIO`, `INITIAL_TICKET_ITEMS`, `INITIAL_COMPRA_ITEMS`) respetando los nombres de tablas y columnas de `references/bd/estructura.sql`.
- **Componentes Comunes y Layout (`frontend/src/components/common/`, `frontend/src/components/layout/`)**:
  - `Badge.jsx` (`CategoryBadge`, `StockBadge`), `Modal.jsx`, `Sidebar.jsx` (con `NavLink` de `react-router-dom`), `Header.jsx` (reloj en vivo) y `DashboardLayout.jsx`.
- **Módulos y Custom Hooks (`frontend/src/pages/`, `frontend/src/hooks/`)**:
  - **Login (`/login`)**: `LoginPage.jsx` y `LoginCard.jsx` con toggle de contraseña, estado de carga simulado y botones demo para Vendedor (`/venta`) y Almacén (`/compra`).
  - **Venta (`/venta`)**: `VentaPage.jsx`, `usePosCart.js`, `CatalogSearch.jsx`, `CategoryFilter.jsx`, `ProductCatalogTable.jsx` y `TicketSummary.jsx` con búsqueda, filtros, atajos (`F2`, `F9`, `F10`, `F12`, `Escape`) y modal de cobro mock.
  - **Compra (`/compra`)**: `CompraPage.jsx`, `usePurchaseOrder.js`, `PurchaseHeaderForm.jsx`, `PurchaseItemsTable.jsx` y `PurchaseSummary.jsx` con tabla dinámica `d_compra`, cálculo de subtotal/IVA 16%/total y confirmación mock.
  - **Inventario (`/inventario`)**: `InventarioPage.jsx`, `useInventory.js`, `InventoryKpiCards.jsx`, `InventoryFilters.jsx`, `InventoryTable.jsx` y `ProductModal.jsx` con KPIs dinámicos, filtros combinados, paginación, exportación CSV y CRUD mock en memoria.
- **Enrutamiento (`frontend/src/App.jsx`)**: Configuración de `BrowserRouter` y `Routes` para `/login`, `/venta`, `/compra` e `/inventario`.

### Verificación
- `pnpm run lint` en `frontend/`: Aprobado (código de salida 0).
- `pnpm run build` en `frontend/`: Compilación exitosa con Vite (`dist/` generado sin errores).

---

## [Actualización de Directrices - React Router DOM] - 2026-11-16

### Cambios Realizados
- **`AGENTS.md`**: Se actualizó la sección de arquitectura de frontend para especificar el uso obligatorio de `react-router-dom` para la navegación y paginación entre las vistas (`/login`, `/venta`, `/compra`, `/inventario`), reemplazando el enfoque MPA anterior.

---

## [Inicialización] - 2026-11-15

### Contexto y Configuración Base
- **Proyecto**: Sistema Gestor de Tienda de Abarrotes (`tienda-app`).
- **Arquitectura**:
  - `backend/`: Node.js (ES Modules), Express 5, MySQL2 (`mysql2`), dotenv, cors.
  - `frontend/`: React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), enfoque Multi-Page App (MPA / NO SPA) para mantener pantallas y módulos independientes.
  - `references/`:
    - `references/bd/estructura.sql`: Esquema DDL de base de datos MySQL (tablas `empleado`, `cliente`, `producto`, `proveedor`, `venta`, `d_venta`, `compra`, `d_compra`, `corte_caja`, `inventario`).
    - `references/ui/`: Diseños y layouts HTML con Tailwind/Material Symbols (`login.html`, `venta.html`, `compra.html`, `inventario.html`).
- **Reglas del Proyecto**:
  - Creación del archivo de gobierno y directrices `AGENTS.md`.
  - Configuración del flujo de mantenimiento de este archivo `HISTORIAL.md`.
  - Regla de gestor de paquetes: **Uso estricto de pnpm** (prohibido `npm` / `yarn`).
  - Cumplimiento estricto de las maquetas de UI y modelo relacional.
