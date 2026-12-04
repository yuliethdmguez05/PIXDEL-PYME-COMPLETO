import { Context } from "../Dependencies/dependencias.ts";
import { VerificarToken } from "../utils/jwt.ts";

async function leerToken(ctx: Context): Promise<string | null> {
  // 1. Header Authorization: Bearer xxx
  const cabecera = ctx.request.headers.get("Authorization");
  if (cabecera?.startsWith("Bearer ")) {
    return cabecera.replace("Bearer ", "");
  }
  // 2. Cookie de sesión
  const cookie = await ctx.cookies.get("pixelpyme_sesion");
  return cookie ?? null;
}

export async function verificarAdministrador(
  ctx: Context,
  next: () => Promise<unknown>,
) {
  try {
    const token = await leerToken(ctx);

    if (!token) {
      ctx.response.status = 401;
      ctx.response.body = { mensaje: "Debes iniciar sesión para acceder." };
      return;
    }

    const datos = (await VerificarToken(token)) as { rol?: string };
    const rol = String(datos.rol ?? "").toLowerCase();

    if (rol !== "admin" && rol !== "administrador") {
      ctx.response.status = 403;
      ctx.response.body = {
        mensaje: "No tienes permisos para acceder a esta sección.",
      };
      return;
    }

    await next();
  } catch (error) {
    console.error("Error verificando administrador:", error);
    ctx.response.status = 401;
    ctx.response.body = {
      mensaje: "La sesión no es válida o ha expirado. Inicia sesión nuevamente.",
    };
  }
}