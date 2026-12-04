import { Router } from "../Dependencies/dependencias.ts";
import {deleteCliente,getClientes,getTotalClientes,postCliente,putCliente} from "../controllers/adminController.ts";
import {crearFactura,facturasDeCliente,misFacturas,miFactura,todasLasFacturas,siguienteNumeroFactura,ponerSelloFactura,obtenerVentasInventario} from "../controllers/facturaController.ts";
import { registrarPago } from "../controllers/pagoController.ts";
import { verificarAdministrador } from "../middlewares/verificarAdministrador.ts";

const adminRouter = new Router();

// ===== Rutas para cualquier usuario con sesión =====
// (misFacturas y miFactura validan el token y el rol por dentro:
//  el admin ve todo, el cliente solo lo suyo)
adminRouter.get("/mis-facturas", misFacturas);
adminRouter.get("/mis-facturas/:id", miFactura);

// ===== Todo lo de abajo requiere rol Administrador =====
adminRouter.use(verificarAdministrador);

// Clientes
adminRouter.get("/clientes/total", getTotalClientes);
adminRouter.get("/clientes", getClientes);
adminRouter.post("/clientes", postCliente);
adminRouter.put("/clientes/:id", putCliente);
adminRouter.delete("/clientes/:id", deleteCliente);

// Facturas, ventas e inventario
adminRouter.get("/siguiente-numero-factura", siguienteNumeroFactura);
adminRouter.post("/facturas", crearFactura);
adminRouter.patch("/facturas/:id/sello", ponerSelloFactura);
adminRouter.get("/clientes/:id/facturas", facturasDeCliente);
adminRouter.get("/todas-las-facturas", todasLasFacturas);
adminRouter.get("/ventas-inventario", obtenerVentasInventario);

// Pagos de cuotas
adminRouter.post("/pagos", registrarPago);

export { adminRouter };