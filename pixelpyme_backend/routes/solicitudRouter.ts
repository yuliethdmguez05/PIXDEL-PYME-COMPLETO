import { Router } from "@oak/oak";

import {
  registrarSolicitud,
  obtenerSolicitudesUsuario,
  obtenerTodasSolicitudes,
  actualizarEstadoSolicitud
} from "../controllers/solicitudController.ts";
import { verificarSesion } from "../middlewares/inicioseccion.ts";
import { verificarAdministrador } from "../middlewares/verificarAdministrador.ts";


const solicitudRouter =
  new Router();


/*
  CREAR SOLICITUD

  POST /api/solicitudes
*/

solicitudRouter.post(
  "/api/solicitudes",
  verificarSesion,
  registrarSolicitud
);


/*
  CONSULTAR SOLICITUDES DE UN USUARIO

  GET /api/solicitudes/usuario/:id
*/

solicitudRouter.get(
  "/api/solicitudes/usuario/:id",
  verificarSesion,
  obtenerSolicitudesUsuario
);


/*
  ADMIN: VER TODAS LAS SOLICITUDES

  GET /api/solicitudes
*/

solicitudRouter.get(
  "/api/solicitudes",
  verificarAdministrador,
  obtenerTodasSolicitudes
);


/*
  ADMIN: CAMBIAR ESTADO

  PATCH /api/solicitudes/:id
*/

solicitudRouter.patch(
  "/api/solicitudes/:id",
  verificarAdministrador,
  actualizarEstadoSolicitud
);

export default solicitudRouter;