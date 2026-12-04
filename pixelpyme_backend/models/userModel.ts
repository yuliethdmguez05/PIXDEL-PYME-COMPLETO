import client from "../utils/db.ts";

export interface Usuario {
  id_usuario?: number;
  nombres: string;
  apellidos: string;
  email: string;
  password: string;
  rol: string;
}

// BUSCAR USUARIO POR CORREO
export async function buscarUsuarioPorEmail(email: string) {
  const resultado = await client.query(
    "SELECT * FROM usuarios WHERE email = ?",
    [email]
  );

  return resultado;
}

// BUSCAR USUARIO POR ID (SIN CONTRASEÑA)
export async function buscarUsuarioPorId(idUsuario: number) {
  const resultado = await client.query(
    "SELECT id_usuario, nombres, apellidos, email, rol FROM usuarios WHERE id_usuario = ?",
    [idUsuario]
  );

  return resultado;
}

// REGISTRAR USUARIO
export async function registrarUsuario(
  nombres: string,
  apellidos: string,
  email: string,
  password: string
) {
  const datos = [nombres, apellidos, email, password, "Usuario"];

  const resultado = await client.query(
    `INSERT INTO usuarios
    (nombres, apellidos, email, password, rol)
    VALUES (?, ?, ?, ?, ?)`,
    datos
  );

  return resultado;
}

// REGISTRAR USUARIO DESDE GOOGLE
export async function registrarUsuarioGoogle(
  nombres: string,
  apellidos: string,
  email: string
) {
  const resultado = await client.query(
    `INSERT INTO usuarios
    (nombres, apellidos, email, password, rol)
    VALUES (?, ?, ?, ?, ?)`,
    [nombres, apellidos, email, "", "Usuario"]
  );

  return resultado;
}
// Lista los clientes, sin la contraseña
export const listarClientes = async () => {
  const resultado = await client.query(
    `SELECT id_usuario, nombres, apellidos, email
     FROM usuarios
     WHERE rol = 'Usuario'
     ORDER BY id_usuario DESC`
  );
  return resultado;
};

// Crea un cliente (el rol siempre queda fijo como 'Usuario')
export const crearCliente = async (
  nombres: string,
  apellidos: string,
  email: string,
  passwordHash: string,
) => {
  return await client.execute(
    `INSERT INTO usuarios (nombres, apellidos, email, password, rol)
     VALUES (?, ?, ?, ?, 'Usuario')`,
    [nombres, apellidos, email, passwordHash],
  );
};

// Actualiza un cliente; si no llega contraseña nueva, no se toca la actual
export const actualizarCliente = async (
  id: number,
  nombres: string,
  apellidos: string,
  email: string,
  passwordHash?: string,
) => {
  if (passwordHash) {
    return await client.execute(
      `UPDATE usuarios SET nombres = ?, apellidos = ?, email = ?, password = ?
       WHERE id_usuario = ? AND rol = 'Usuario'`,
      [nombres, apellidos, email, passwordHash, id],
    );
  }
  return await client.execute(
    `UPDATE usuarios SET nombres = ?, apellidos = ?, email = ?
     WHERE id_usuario = ? AND rol = 'Usuario'`,
    [nombres, apellidos, email, id],
  );
};

// Cuenta solo los usuarios con rol 'Usuario' (los administradores no son clientes)
export const contarClientes = async () => {
  const resultado = await client.query(
    "SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'Usuario'"
  );
  // Number() por si el driver devuelve el conteo como BigInt
  return Number(resultado[0].total);
};

// Elimina un cliente (el AND rol evita borrar administradores por error)

export const eliminarCliente = async (id: number) => {
  // Inicia una transacción para mantener la integridad de los datos.
  await client.execute("START TRANSACTION");

  try {
    // Comprueba que exista y que sea un usuario normal.
    const resultado = await client.execute(
      `SELECT id_usuario
       FROM usuarios
       WHERE id_usuario = ? AND rol = 'Usuario'`,
      [id],
    );

    if (!resultado.rows || resultado.rows.length === 0) {
      await client.execute("ROLLBACK");
      return { afectadas: 0 };
    }

    // Elimina primero los registros dependientes de recuperación.
    await client.execute(
      `DELETE FROM recuperacion_password
       WHERE id_usuario = ?`,
      [id],
    );

    // Después elimina al usuario.
    const eliminacion = await client.execute(
      `DELETE FROM usuarios
       WHERE id_usuario = ? AND rol = 'Usuario'`,
      [id],
    );

    await client.execute("COMMIT");

    return eliminacion;
  } catch (error) {
    await client.execute("ROLLBACK");
    throw error;
  }
};




export async function actualizarPasswordUsuario(
  idUsuario: number,
  passwordHash: string
) {
  return await client.execute(
    `UPDATE usuarios
     SET password = ?
     WHERE id_usuario = ?`,
    [passwordHash, idUsuario]
  );
}

export async function guardarVerificacionCorreo(
  nombres: string,
  apellidos: string,
  email: string,
  passwordHash: string,
  codigoHash: string,
  expiraEn: string,
  aceptaTerminos: boolean,
  aceptaDatos: boolean
) {
  return await client.execute(
    `INSERT INTO verificaciones_correo
    (nombres, apellidos, email, password_hash, codigo_hash,
     expira_en, intentos, acepta_terminos, acepta_datos)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    ON DUPLICATE KEY UPDATE
      nombres = VALUES(nombres),
      apellidos = VALUES(apellidos),
      password_hash = VALUES(password_hash),
      codigo_hash = VALUES(codigo_hash),
      expira_en = VALUES(expira_en),
      intentos = 0,
      acepta_terminos = VALUES(acepta_terminos),
      acepta_datos = VALUES(acepta_datos)`,
    [
      nombres,
      apellidos,
      email,
      passwordHash,
      codigoHash,
      expiraEn,
      aceptaTerminos ? 1 : 0,
      aceptaDatos ? 1 : 0
    ]
  );
}



export async function buscarVerificacionCorreo(email: string) {
  return await client.query(
    `SELECT *,
       (expira_en > UTC_TIMESTAMP()) AS vigente
     FROM verificaciones_correo
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
}


export async function eliminarVerificacionCorreo(email: string) {
  return await client.execute(
    `DELETE FROM verificaciones_correo WHERE email = ?`,
    [email]
  );
}

export async function sumarIntentoVerificacion(email: string) {
  return await client.execute(
    `UPDATE verificaciones_correo
     SET intentos = intentos + 1
     WHERE email = ?`,
    [email]
  );
}

// GUARDAR ACEPTACIÓN DE TÉRMINOS Y POLÍTICA DE PRIVACIDAD
export async function guardarAceptacionLegal(
  idUsuario: number,
  versionTerminos: string,
  versionPrivacidad: string
) {
  return await client.execute(
    `INSERT INTO aceptaciones_legales
    (id_usuario, version_terminos, version_privacidad)
    VALUES (?, ?, ?)`,
    [idUsuario, versionTerminos, versionPrivacidad]
  );
}
