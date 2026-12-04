import { Context, RouterContext } from "@oak/oak";

import {
  crearSolicitud,
  buscarSolicitudesPorUsuario,
  buscarTodasLasSolicitudes,
  cambiarEstadoSolicitud,
} from "../models/solicitudModel.ts";

// =====================================
// CREAR SOLICITUD
// =====================================

export async function registrarSolicitud(ctx: Context) {
  try {
    const body = await ctx.request.body.json();

    const { producto_id, asunto, descripcion } = body;
    const usuarioAutenticado = Number(ctx.state.usuario?.id);
    const id_usuario = Number.isInteger(usuarioAutenticado) && usuarioAutenticado > 0
      ? usuarioAutenticado
      : Number(body.usuario_id);

    // VALIDAR DATOS
    if (!id_usuario || !asunto || !descripcion) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "Usuario, asunto y descripción son obligatorios",
      };
      return;
    }

    // CREAR SOLICITUD
    await crearSolicitud({
      id_usuario,
      id_producto: producto_id ?? null,
      asunto,
      descripcion,
    });

    ctx.response.status = 201;
    ctx.response.body = {
      mensaje: "Solicitud creada correctamente",
    };
  } catch (error) {
    console.error("Error al crear solicitud:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "Error interno del servidor",
    };
  }
}

// =====================================
// CONSULTAR SOLICITUDES DEL USUARIO
// =====================================

export async function obtenerSolicitudesUsuario(
  ctx: RouterContext<"/api/solicitudes/usuario/:id">,
) {
  try {
    const usuario_id = Number(ctx.params.id);

    if (!Number.isInteger(usuario_id) || usuario_id <= 0) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "ID de usuario inválido",
      };
      return;
    }

    const idAutenticado = Number(ctx.state.usuario?.id);
    const rolAutenticado = String(ctx.state.usuario?.rol ?? "").toLowerCase();
    const esAdmin = rolAutenticado === "admin" || rolAutenticado === "administrador";

    if (!esAdmin && idAutenticado !== usuario_id) {
      ctx.response.status = 403;
      ctx.response.body = {
        mensaje: "No tienes permisos para consultar estas solicitudes",
      };
      return;
    }

    const solicitudes = await buscarSolicitudesPorUsuario(usuario_id);

    ctx.response.status = 200;
    ctx.response.body = solicitudes;
  } catch (error) {
    console.error("Error al obtener solicitudes:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "Error interno del servidor",
    };
  }
}

// =====================================
// ADMIN: VER TODAS LAS SOLICITUDES
// =====================================

export async function obtenerTodasSolicitudes(ctx: Context) {
  try {
    const solicitudes = await buscarTodasLasSolicitudes();

    ctx.response.status = 200;
    ctx.response.body = solicitudes;
  } catch (error) {
    console.error("Error al obtener todas las solicitudes:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "Error interno del servidor",
    };
  }
}

// =====================================
// ADMIN: CAMBIAR ESTADO DE UNA SOLICITUD
// =====================================

export async function actualizarEstadoSolicitud(
  ctx: RouterContext<"/api/solicitudes/:id">,
) {
  try {
    const id = Number(ctx.params.id);
    const { estado } = await ctx.request.body.json();

    if (!Number.isInteger(id) || id <= 0 || !["pendiente", "atendida"].includes(String(estado))) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "ID o estado inválido",
      };
      return;
    }

    const resultado = await cambiarEstadoSolicitud(id, estado);

    if ((resultado as { affectedRows?: number }).affectedRows === 0) {
      ctx.response.status = 404;
      ctx.response.body = {
        mensaje: "Solicitud no encontrada",
      };
      return;
    }

    ctx.response.status = 200;
    ctx.response.body = {
      mensaje: "Solicitud actualizada",
    };
  } catch (error) {
    console.error("Error al actualizar solicitud:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "Error interno del servidor",
    };
  }
}