
import { Context } from "@oak/oak";
import { VerificarToken } from "../utils/jwt.ts";
import {
  obtenerFavoritos,
  agregarFavorito,
  eliminarFavorito,
} from "../models/favoritoModel.ts";

// Obtener el usuario desde la cookie de sesión verificada o el header Authorization
async function obtenerIdUsuario(ctx: Context): Promise<number | null> {
  try {
    let token = await ctx.cookies.get("pixelpyme_sesion");

    if (!token) {
      const authHeader = ctx.request.headers.get("Authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7).trim();
      }
    }

    if (!token) {
      return null;
    }

    const datos = await VerificarToken(token);
    const id = Number(datos.id ?? datos.id_usuario);

    if (!Number.isInteger(id) || id <= 0) {
      return null;
    }

    return id;
  } catch (error) {
    console.warn("No se pudo verificar token en favoritos:", error);
    return null;
  }
}

// Listar favoritos
export async function listarFavoritos(ctx: Context) {
  const id_usuario = await obtenerIdUsuario(ctx);

  if (id_usuario === null) {
    ctx.response.status = 401;
    ctx.response.body = { mensaje: "Debes iniciar sesión" };
    return;
  }

  try {
    ctx.response.status = 200;
    ctx.response.body = await obtenerFavoritos(id_usuario);
  } catch (error) {
    console.error("Error al consultar favoritos:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al consultar favoritos" };
  }
}

// Agregar favorito
export async function guardarFavorito(ctx: Context) {
  const id_usuario = await obtenerIdUsuario(ctx);
  const partes = ctx.request.url.pathname.split("/");
const id_producto = Number(partes[partes.length - 1]);

  if (id_usuario === null) {
    ctx.response.status = 401;
    ctx.response.body = { mensaje: "Debes iniciar sesión" };
    return;
  }

  if (!Number.isInteger(id_producto) || id_producto <= 0) {
    ctx.response.status = 400;
    ctx.response.body = { mensaje: "ID de producto inválido" };
    return;
  }

  try {
    const resultado = await agregarFavorito(id_usuario, id_producto);

    ctx.response.status = 200;
    ctx.response.body = {
      mensaje: "Producto agregado a favoritos",
      resultado,
    };
  } catch (error) {
    console.error("Error al guardar favorito:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al guardar el favorito" };
  }
}

// Eliminar favorito
export async function quitarFavorito(ctx: Context) {
  const id_usuario = await obtenerIdUsuario(ctx);
const partes = ctx.request.url.pathname.split("/");
const id_producto = Number(partes[partes.length - 1]);
  if (id_usuario === null) {
    ctx.response.status = 401;
    ctx.response.body = { mensaje: "Debes iniciar sesión" };
    return;
  }

  if (!Number.isInteger(id_producto) || id_producto <= 0) {
    ctx.response.status = 400;
    ctx.response.body = { mensaje: "ID de producto inválido" };
    return;
  }

  try {
    await eliminarFavorito(id_usuario, id_producto);

    ctx.response.status = 200;
    ctx.response.body = { mensaje: "Producto eliminado de favoritos" };
  } catch (error) {
    console.error("Error al eliminar favorito:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al eliminar el favorito" };
  }
}
