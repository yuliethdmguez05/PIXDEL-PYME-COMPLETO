import { Context } from "@oak/oak";

import {
  buscarUsuarioPorEmail,
  registrarUsuarioGoogle
} from "../models/userModel.ts";

import { generarToken } from "../utils/jwt.ts";

// Iniciar sesión con Google
export function iniciarGoogle(ctx: Context) {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const redirectUri = Deno.env.get("GOOGLE_REDIRECT_URI");

  if (!clientId || !redirectUri) {
    ctx.response.status = 500;
    ctx.response.body = {
      message: "Faltan las variables de configuración de Google"
    };
    return;
  }

  const url = new URL(
    "https://accounts.google.com/o/oauth2/v2/auth"
  );

  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");

  ctx.response.redirect(url.toString());
}

// Recibir respuesta de Google
export async function callbackGoogle(ctx: Context) {
  try {
    const code = ctx.request.url.searchParams.get("code");

    if (!code) {
      ctx.response.status = 400;
      ctx.response.body = {
        message: "No se recibió el código de Google"
      };
      return;
    }

    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
    const redirectUri = Deno.env.get("GOOGLE_REDIRECT_URI");

    if (!clientId || !clientSecret || !redirectUri) {
      ctx.response.status = 500;
      ctx.response.body = {
        message: "Faltan las variables de configuración de Google"
      };
      return;
    }

    // Intercambiar el código de Google por un token
    const tokenResponse = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code"
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error(
        "Error obteniendo token de Google:",
        tokenData
      );

      ctx.response.status = 400;
      ctx.response.body = {
        message: "No se pudo obtener el token de Google"
      };
      return;
    }

    // Obtener información del usuario de Google
    const userResponse = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`
        }
      }
    );

    const datosGoogle = await userResponse.json();

    if (!userResponse.ok) {
      console.error(
        "Error obteniendo usuario de Google:",
        datosGoogle
      );

      ctx.response.status = 400;
      ctx.response.body = {
        message: "No se pudieron obtener los datos de Google"
      };
      return;
    }

    // Datos recibidos de Google
    const email = datosGoogle.email;
    const nombres = datosGoogle.given_name || "";
    const apellidos = datosGoogle.family_name || "";

    if (!email) {
      ctx.response.status = 400;
      ctx.response.body = {
        message: "Google no proporcionó un correo electrónico"
      };
      return;
    }

    // Buscar usuario en PixelPyme
    let usuarios = await buscarUsuarioPorEmail(email);

    // Registrar usuario si no existe
    if (usuarios.length === 0) {
      await registrarUsuarioGoogle(
        nombres,
        apellidos,
        email
      );

      usuarios = await buscarUsuarioPorEmail(email);
    }

    if (usuarios.length === 0) {
      ctx.response.status = 500;
      ctx.response.body = {
        message: "No se pudo crear o encontrar el usuario"
      };
      return;
    }

    const usuario = usuarios[0];

    // Crear JWT propio de PixelPyme
    const token = await generarToken(
      usuario.id_usuario,
      usuario.email,
      usuario.rol
    );

    // Crear cookie de sesión
    await ctx.cookies.set("pixelpyme_sesion", token, {
      httpOnly: true,
      secure: false, // Solo para desarrollo local con HTTP
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 1000
    });

    // Enviar el token, nombre y apellido en la URL para que Astro los lea
    const parametros = new URLSearchParams({
      token,
      nombre: usuario.nombres || nombres,
      apellido: usuario.apellidos || apellidos
    });

    const rolNormalizado = String(usuario.rol ?? "").trim().toLowerCase();

    // Redirigir según el rol
    if (rolNormalizado === "administrador" || rolNormalizado === "admin") {
      ctx.response.redirect(
        `http://localhost:4321/Administrador?${parametros.toString()}`
      );
    } else {
      ctx.response.redirect(
        `http://localhost:4321/usuario?${parametros.toString()}`
      );
    }
  } catch (error) {
    console.error("Error en Google Login:", error);

    ctx.response.status = 500;
    ctx.response.body = {
      message: "Error interno al iniciar sesión con Google"
    };
  }
}
