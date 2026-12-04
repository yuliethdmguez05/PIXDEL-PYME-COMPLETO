
import { Router } from "@oak/oak";

import {
  listarProductos,
  buscarProductoPorId,
  editarProducto,
  borrarProducto,
  listarCategorias,
  listarTipos,
  agregarProducto,
} from "../controllers/productoController.ts";

import { verificarAdministrador } from "../middlewares/verificarAdministrador.ts";

const productoRouter = new Router();

// Rutas públicas
productoRouter.get("/api/productos", listarProductos);
productoRouter.get("/api/productos/:id", buscarProductoPorId);
productoRouter.get("/api/categorias", listarCategorias);
productoRouter.get("/api/tipos-productos", listarTipos);

// Rutas exclusivas de administrador
productoRouter.post(
  "/api/productos",
  verificarAdministrador,
  agregarProducto,
);

productoRouter.put("/api/productos/:id", verificarAdministrador, editarProducto);
productoRouter.delete("/api/productos/:id", verificarAdministrador, borrarProducto);

export default productoRouter;
