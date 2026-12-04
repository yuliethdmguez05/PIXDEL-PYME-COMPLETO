
import { Context } from "@oak/oak";

import { buscarUsuarioPorEmail, buscarUsuarioPorId } from "../models/userModel.ts";
import { compararPassword } from "../utils/hash.ts";
import { generarToken } from "../utils/jwt.ts";

export async function postLogin(ctx: Context) {
  const { request, response } = ctx;

  try {
    // Obtener los datos enviados desde el formulario.
    const datosLogin = await request.body.json();
    const { email, password } = datosLogin;

    // Buscar al usuario por su correo.
    const usuario = await buscarUsuarioPorEmail(email);

    if (usuario.length === 0) {
      response.status = 404;
      response.body = {
        Message: "Usuario no encontrado"
      };
      return;
    }

    // Verificar la contraseña.
    const passwordCorrecta = await compararPassword(
      password,
      usuario[0].password
    );

    if (!passwordCorrecta) {
      response.status = 401;
      response.body = {
        Message: "Contraseña incorrecta"
      };
      return;
    }

    // Generar el token de sesión.
    const token = await generarToken(
      usuario[0].id_usuario,
      usuario[0].email,
      usuario[0].rol
    );

    // Crear la cookie de sesión.
    await ctx.cookies.set("pixelpyme_sesion", token, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 1000
    });

    // Enviar los datos del usuario que inició sesión.
    response.status = 200;

    response.body = {
      Message: "Login exitoso",
      token: token,
      rol: usuario[0].rol,
      usuario: {
        id: usuario[0].id_usuario,
        email: usuario[0].email,
        nombre: usuario[0].nombres,
        apellido: usuario[0].apellidos
      }
    };

  } catch (error) {
    const mensajeError = error instanceof Error ? error.message : String(error);
    console.error("Error en el login:", mensajeError);
    console.error("Stack:", error instanceof Error ? error.stack : "sin stack");

    response.status = 500;
    response.body = {
      Message: "Error interno del servidor",
      detalle: mensajeError
    };
  }
}

export async function getMiPerfil(ctx: Context) {
  try {
    const idUsuario = Number(ctx.state.usuario?.id);
    if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
      ctx.response.status = 401;
      ctx.response.body = { mensaje: "Sesión no válida" };
      return;
    }

    const filas = await buscarUsuarioPorId(idUsuario);
    if (!filas || filas.length === 0) {
      ctx.response.status = 404;
      ctx.response.body = { mensaje: "Usuario no encontrado" };
      return;
    }

    ctx.response.status = 200;
    ctx.response.body = filas[0];
  } catch (error) {
    console.error("Error al consultar perfil:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al consultar el perfil del usuario" };
  }
}
