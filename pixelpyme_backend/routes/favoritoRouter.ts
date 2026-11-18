
import { Router } from "@oak/oak";

import {
  listarFavoritos,
  guardarFavorito,
  quitarFavorito,
} from "../controllers/favoritoController.ts";

const favoritoRouter = new Router();

favoritoRouter.get("/api/favoritos", listarFavoritos);

favoritoRouter.post(
  "/api/favoritos/:id_producto",
  guardarFavorito,
);

favoritoRouter.delete(
  "/api/favoritos/:id_producto",
  quitarFavorito,
);

export default favoritoRouter;
