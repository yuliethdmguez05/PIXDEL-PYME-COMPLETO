import {
  buscarUsuarioPorEmail,
  actualizarPasswordUsuario
} from "../models/userModel.ts";

import {
  guardarTokenRecuperacion,
  buscarTokenRecuperacion,
  marcarTokenUsado
} from "../models/recuperacionPasswordModel.ts";

import { hashPassword } from "../utils/hash.ts";
import { enviarCorreo } from "../utils/correo.ts";

interface ContextoRecuperacion {
  request: {
    body: {
      json(): Promise<{
        email?: string;
        token?: string;
        password?: string;
      }>;
    };
  };
  response: {
    status: number;
    body: unknown;
  };
}

// SOLICITAR RECUPERACIÓN
export async function solicitarRecuperacion(
  ctx: ContextoRecuperacion
) {
  try {
    const body = await ctx.request.body.json();
    const email = body.email?.trim().toLowerCase();

    if (!email) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "El correo electrónico es obligatorio"
      };
      return;
    }

    const resultado = await buscarUsuarioPorEmail(email);

    if (!resultado || resultado.length === 0) {
      ctx.response.status = 404;
      ctx.response.body = {
        mensaje: "No existe un usuario con ese correo"
      };
      return;
    }

    const usuario = resultado[0];

    // Generar código de seis dígitos.
    const token = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    // El código vence en 15 minutos.
    const fechaExpiracion = new Date(
      Date.now() + 15 * 60 * 1000
    );

    // Guardar el código en la base de datos.
    await guardarTokenRecuperacion(
      usuario.id_usuario,
      token,
      fechaExpiracion
    );

    // Enviar el código al correo del usuario.
    await enviarCorreo(
      email,
      "Código para recuperar tu contraseña - PixelPyme",
      `Hola ${usuario.nombres || ""},

Recibimos una solicitud para restablecer tu contraseña de PixelPyme.

Tu código de verificación es: ${token}

Este código vence en 15 minutos y solo puede utilizarse una vez.

Si no solicitaste este cambio, puedes ignorar este mensaje.

Saludos,
Equipo PixelPyme`
    );

    // No mostrar el código en la terminal.
    console.log(
      "Correo de recuperación enviado correctamente a:",
      email
    );

    ctx.response.status = 200;
    ctx.response.body = {
      mensaje: "Te enviamos el código de recuperación a tu correo"
    };
  } catch (error) {
    console.error("Error en recuperación:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "No se pudo enviar el código. Inténtalo nuevamente."
    };
  }
}

// VERIFICAR CÓDIGO
export async function verificarCodigoRecuperacion(
  ctx: ContextoRecuperacion
) {
  try {
    const body = await ctx.request.body.json();
    const token = body.token?.trim();

    if (!token) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "El código es obligatorio"
      };
      return;
    }

    const resultado = await buscarTokenRecuperacion(token);

    if (!resultado || resultado.length === 0) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "El código es incorrecto, ya se usó o ha expirado"
      };
      return;
    }

    ctx.response.status = 200;
    ctx.response.body = {
      mensaje: "Código verificado correctamente"
    };
  } catch (error) {
    console.error("Error verificando código:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "Error interno del servidor"
    };
  }
}

// RESTABLECER CONTRASEÑA
export async function restablecerPassword(
  ctx: ContextoRecuperacion
) {
  try {
    const body = await ctx.request.body.json();

    const token = body.token?.trim();
    const password = body.password;

    if (!token || !password) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "El código y la nueva contraseña son obligatorios"
      };
      return;
    }

    if (password.length < 8) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "La contraseña debe tener al menos 8 caracteres"
      };
      return;
    }

    // Comprobar nuevamente que el código sea válido.
    const resultado = await buscarTokenRecuperacion(token);

    if (!resultado || resultado.length === 0) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "El código es incorrecto, ya se usó o ha expirado"
      };
      return;
    }

    const registro = resultado[0];

    // Encriptar y actualizar la contraseña.
    const passwordHash = await hashPassword(password);

    await actualizarPasswordUsuario(
      registro.id_usuario,
      passwordHash
    );

    // Marcar el código como utilizado.
    await marcarTokenUsado(token);

    ctx.response.status = 200;
    ctx.response.body = {
      mensaje: "Contraseña actualizada correctamente"
    };
  } catch (error) {
    console.error("Error restableciendo contraseña:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      mensaje: "No se pudo actualizar la contraseña"
    };
  }
}