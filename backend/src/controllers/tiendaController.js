import { tiendaService } from '../services/tiendaService.js';

/**
 * Controladores HTTP con formato de respuesta estandarizado.
 */
export const tiendaController = {
  async health(req, res, next) {
    try {
      const data = await tiendaService.checkHealth();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getEmpleados(req, res, next) {
    try {
      const data = await tiendaService.listarEmpleados();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getClientes(req, res, next) {
    try {
      const data = await tiendaService.listarClientes();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getProveedores(req, res, next) {
    try {
      const data = await tiendaService.listarProveedores();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getProductos(req, res, next) {
    try {
      const data = await tiendaService.listarProductos();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getInventario(req, res, next) {
    try {
      const data = await tiendaService.listarInventario(req.query.estado);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getVentas(req, res, next) {
    try {
      const data = await tiendaService.listarVentas();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getVentaById(req, res, next) {
    try {
      const data = await tiendaService.obtenerVentaPorId(req.params.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async createVenta(req, res, next) {
    try {
      const data = await tiendaService.registrarVenta(req.body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getCompras(req, res, next) {
    try {
      const data = await tiendaService.listarCompras();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getCompraById(req, res, next) {
    try {
      const data = await tiendaService.obtenerCompraPorId(req.params.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async createCompra(req, res, next) {
    try {
      const data = await tiendaService.registrarCompra(req.body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getReportesResumen(req, res, next) {
    try {
      const data = await tiendaService.obtenerResumenReportes();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getComprasPorProveedor(req, res, next) {
    try {
      const data = await tiendaService.listarComprasPorProveedorMes(req.query);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async getCortesCaja(req, res, next) {
    try {
      const data = await tiendaService.listarCortesCaja();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async previewCorteCaja(req, res, next) {
    try {
      const data = await tiendaService.previsualizarCorteCaja({
        id_empleado: req.query.id_empleado,
        f_inicio: req.query.f_inicio,
        monto_inicial: req.query.monto_inicial,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async createCorteCaja(req, res, next) {
    try {
      const data = await tiendaService.registrarCorteCaja(req.body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async loginAdmin(req, res, next) {
    try {
      const data = await tiendaService.autenticarAdmin(req.body?.password);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async createEmpleado(req, res, next) {
    try {
      const data = await tiendaService.crearEmpleado(req.body);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async updateEmpleado(req, res, next) {
    try {
      const data = await tiendaService.actualizarEmpleado(req.params.id, req.body);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  async deleteInventario(req, res, next) {
    try {
      const data = await tiendaService.eliminarInventario(req.params.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
};
