
import type { Context } from "../Dependencies/dependencias.ts";

import {
  buscarUsuarioPorEmail,
  registrarUsuario,
  guardarVerificacionCorreo,
  buscarVerificacionCorreo,
  eliminarVerificacionCorreo,
  sumarIntentoVerificacion,
  guardarAceptacionLegal
} from "../models/userModel.ts";

import { hashPassword } from "../utils/hash.ts";
import { enviarCorreo } from "../utils/correo.ts";

function correoTieneFormatoValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function hashCodigo(codigo: string): Promise<string> {
  const datos = new TextEncoder().encode(codigo);
  const hash = await crypto.subtle.digest("SHA-256", datos);

  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function generarCodigo(): string {
  const numero =
    crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;

  return numero.toString().padStart(6, "0");
}

// PASO 1: RECIBIR REGISTRO Y ENVIAR CÓDIGO
export async function postRegistro(ctx: Context) {
  const { request, response } = ctx;

  try {
    const datos = await request.body.json();

    const {
      nombres,
      apellidos,
      email,
      password,
      aceptarTerminos,
      aceptarDatos
    } = datos;

    if (
      typeof nombres !== "string" ||
      typeof apellidos !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !nombres.trim() ||
      !apellidos.trim() ||
      !email.trim() ||
      !password
    ) {
      response.status = 400;
      response.body = {
        Message: "Todos los campos son obligatorios"
      };
      return;
    }

    // Comprobar que ambas casillas estén marcadas
    if (aceptarTerminos !== true || aceptarDatos !== true) {
      response.status = 400;
      response.body = {
        Message: "Debes aceptar los términos y la política de privacidad"
      };
      return;
    }

    if (!correoTieneFormatoValido(email.trim())) {
      response.status = 400;
      response.body = {
        Message: "El correo electrónico no tiene un formato válido"
      };
      return;
    }

    if (password.length < 8) {
      response.status = 400;
      response.body = {
        Message: "La contraseña debe tener al menos 8 caracteres"
      };
      return;
    }

    const emailNormalizado = email.trim().toLowerCase();

    const usuarioExistente =
      await buscarUsuarioPorEmail(emailNormalizado);

    if (usuarioExistente.length > 0) {
      response.status = 409;
      response.body = {
        Message: "El correo ya está registrado"
      };
      return;
    }

    const codigo = generarCodigo();
    const codigoProtegido = await hashCodigo(codigo);
    const passwordHash = await hashPassword(password);

    const expiraEn = new Date(Date.now() + 10 * 60 * 1000)
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");

    await guardarVerificacionCorreo(
      nombres.trim(),
      apellidos.trim(),
      emailNormalizado,
      passwordHash,
      codigoProtegido,
      expiraEn,
      aceptarTerminos,
      aceptarDatos
    );

    try {
      await enviarCorreo(
        emailNormalizado,
        "Código de verificación - PixelPyme",
        `Hola ${nombres.trim()}.

Tu código de verificación de PixelPyme es: ${codigo}

Este código vence en 10 minutos.
Si no solicitaste este registro, ignora este mensaje.`
      );
    } catch (error) {
      await eliminarVerificacionCorreo(emailNormalizado);
      throw error;
    }

    response.status = 200;
    response.body = {
      Message: "Te enviamos un código de verificación. Revisa tu correo."
    };

  } catch (error) {
    console.error("ERROR AL SOLICITAR VERIFICACIÓN:", error);

    response.status = 500;
    response.body = {
      Message: "No pudimos enviar el código. Inténtalo nuevamente."
    };
  }
}

// PASO 2: COMPROBAR CÓDIGO Y CREAR CUENTA
export async function postVerificarCorreo(ctx: Context) {
  const { request, response } = ctx;

  try {
    const datos = await request.body.json();
    const email = datos.email;
    const codigo = datos.codigo;

    if (
      typeof email !== "string" ||
      typeof codigo !== "string" ||
      !correoTieneFormatoValido(email.trim()) ||
      !/^\d{6}$/.test(codigo)
    ) {
      response.status = 400;
      response.body = {
        Message: "Escribe un correo válido y el código de seis dígitos"
      };
      return;
    }

    const emailNormalizado = email.trim().toLowerCase();

    const verificaciones =
      await buscarVerificacionCorreo(emailNormalizado);

    if (verificaciones.length === 0) {
      response.status = 404;
      response.body = {
        Message: "No hay una verificación pendiente para ese correo"
      };
      return;
    }

    const verificacion = verificaciones[0];

    if (
      Number(verificacion.acepta_terminos) !== 1 ||
      Number(verificacion.acepta_datos) !== 1
    ) {
      await eliminarVerificacionCorreo(emailNormalizado);

      response.status = 400;
      response.body = {
        Message: "No se registró la aceptación de las condiciones"
      };
      return;
    }

    if (Number(verificacion.intentos) >= 5) {
      await eliminarVerificacionCorreo(emailNormalizado);

      response.status = 429;
      response.body = {
        Message: "Superaste los intentos. Solicita un código nuevo."
      };
      return;
    }

    if (Number(verificacion.vigente) !== 1) {
      await eliminarVerificacionCorreo(emailNormalizado);

      response.status = 400;
      response.body = {
        Message: "El código venció. Regístrate nuevamente para recibir otro."
      };
      return;
    }

    const codigoProtegido = await hashCodigo(codigo);

    if (codigoProtegido !== verificacion.codigo_hash) {
      await sumarIntentoVerificacion(emailNormalizado);

      if (Number(verificacion.intentos) + 1 >= 5) {
        await eliminarVerificacionCorreo(emailNormalizado);

        response.status = 429;
        response.body = {
          Message: "Superaste los intentos. Solicita un código nuevo."
        };
        return;
      }

      response.status = 400;
      response.body = {
        Message: "El código es incorrecto"
      };
      return;
    }

    const usuarioExistente =
      await buscarUsuarioPorEmail(emailNormalizado);

    if (usuarioExistente.length > 0) {
      await eliminarVerificacionCorreo(emailNormalizado);

      response.status = 409;
      response.body = {
        Message: "El correo ya está registrado"
      };
      return;
    }

    const resultado = await registrarUsuario(
      verificacion.nombres,
      verificacion.apellidos,
      emailNormalizado,
      verificacion.password_hash
    );

    const idUsuario = Number(resultado.insertId);

    if (!idUsuario) {
      throw new Error("No se pudo obtener el ID del usuario registrado");
    }

    await guardarAceptacionLegal(
      idUsuario,
      "1.0",
      "1.0"
    );

    await eliminarVerificacionCorreo(emailNormalizado);

    response.status = 201;
    response.body = {
      Message: "Correo verificado y usuario registrado correctamente"
    };

  } catch (error) {
    console.error("ERROR AL VERIFICAR CORREO:", error);

    response.status = 500;
    response.body = {
      Message: "No pudimos verificar el código. Inténtalo nuevamente."
    };
  }
}
