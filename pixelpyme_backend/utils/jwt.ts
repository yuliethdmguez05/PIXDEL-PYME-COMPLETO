
import {
  create,
  verify,
  getNumericDate,
} from "../Dependencies/dependencias.ts";

function obtenerClaveSecreta(): string {
  const clave = Deno.env.get("JWT_SECRET");

  if (!clave) {
    throw new Error("Falta configurar JWT_SECRET en el archivo .env");
  }

  return clave;
}

async function importarClave() {
  return await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(obtenerClaveSecreta()),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign", "verify"],
  );
}

export async function generarToken(
  id: number,
  email: string,
  rol: string,
) {
  // AQUÍ va la expiración del token
  const datos = {
    id,
    email,
    rol,
    exp: getNumericDate(60 * 60),
  };

  const clave = await importarClave();

  // create recibe solamente 3 argumentos
  const token = await create(
    { alg: "HS256", typ: "JWT" },
    datos,
    clave,
  );

  return token;
}

export async function VerificarToken(token: string) {
  const clave = await importarClave();
  const datos = await verify(token, clave);

  return datos;
}
