import { Context, Next } from "@oak/oak";
import { VerificarToken } from "../utils/jwt.ts";

// Verifica que el usuario esté logueado (por header Bearer o cookie de sesión)
export const verificarSesion = async (ctx: Context, next: Next) => {
  const authHeader = ctx.request.headers.get("Authorization");
  let token: string | null = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    token = (await ctx.cookies.get("pixelpyme_sesion")) ?? null;
  }

  if (!token) {
    ctx.response.status = 401;
    ctx.response.body = { mensaje: "Debes iniciar sesión para realizar esta acción" };
    return;
  }

  try {
    const payload = await VerificarToken(token);
    // Guardamos los datos del usuario en el contexto para usarlos después
    ctx.state.usuario = payload;
    await next();
  } catch {
    ctx.response.status = 401;
    ctx.response.body = { mensaje: "Token inválido o expirado" };
  }
};

// Verifica que el usuario tenga uno de los roles permitidos
export const verificarRol = (rolesPermitidos: string[]) => {
  return async (ctx: Context, next: Next) => {
    const usuario = ctx.state.usuario;

    if (!usuario || !rolesPermitidos.includes(usuario.rol)) {
      ctx.response.status = 403;
      ctx.response.body = { message: "No tenés permisos para realizar esta acción" };
      return;
    }

    await next();
  };
};