import { Router } from "@oak/oak";

import {
  registrarSolicitud,
  obtenerSolicitudesUsuario,
  obtenerTodasSolicitudes,
  actualizarEstadoSolicitud
} from "../controllers/solicitudController.ts";


const solicitudRouter =
  new Router();


/*
  CREAR SOLICITUD

  POST /api/solicitudes
*/

solicitudRouter.post(
  "/api/solicitudes",
  registrarSolicitud
);


/*
  CONSULTAR SOLICITUDES DE UN USUARIO

  GET /api/solicitudes/usuario/:id
*/

solicitudRouter.get(
  "/api/solicitudes/usuario/:id",
  obtenerSolicitudesUsuario
);


/*
  ADMIN: VER TODAS LAS SOLICITUDES

  GET /api/solicitudes
*/

solicitudRouter.get(
  "/api/solicitudes",
  obtenerTodasSolicitudes
);


/*
  ADMIN: CAMBIAR ESTADO

  PATCH /api/solicitudes/:id
*/

solicitudRouter.patch(
  "/api/solicitudes/:id",
  actualizarEstadoSolicitud
);

export default solicitudRouter;