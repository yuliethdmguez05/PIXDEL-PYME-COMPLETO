import db from "../utils/db.ts";

export interface Solicitud {
  id_solicitud?: number;
  id_usuario: number;
  id_producto?: number;
  asunto: string;
  descripcion: string;
  fecha?: Date;
  estado?: string;
}


// =====================================
// CREAR SOLICITUD
// =====================================

export async function crearSolicitud(
  solicitud: Solicitud
) {

  const resultado = await db.execute(
    `
    INSERT INTO solicitudes
    (
      id_usuario,
      id_producto,
      asunto,
      descripcion
    )
    VALUES (?, ?, ?, ?)
    `,
    [
      solicitud.id_usuario,
      solicitud.id_producto ?? null,
      solicitud.asunto,
      solicitud.descripcion
    ]
  );

  return resultado;
}


// =====================================
// BUSCAR SOLICITUDES DE UN USUARIO
// =====================================

export async function buscarSolicitudesPorUsuario(
  id_usuario: number
) {

  const resultado = await db.query(
    `
    SELECT
      s.id_solicitud,
      s.id_usuario,
      s.id_producto,
      p.nombre AS nombre_producto,
      s.asunto,
      s.descripcion,
      s.fecha,
      COALESCE(s.estado, 'pendiente') AS estado
    FROM solicitudes s
    LEFT JOIN productos p ON p.id_producto = s.id_producto
    WHERE s.id_usuario = ?
    ORDER BY s.fecha DESC
    `,
    [id_usuario]
  );

  return resultado;
}


// =====================================
// ADMIN: BUSCAR TODAS LAS SOLICITUDES
// =====================================

export async function buscarTodasLasSolicitudes() {

  const resultado = await db.query(
    `
    SELECT
      s.id_solicitud AS id,
      COALESCE(CONCAT(u.nombres, ' ', u.apellidos), CONCAT('Usuario #', s.id_usuario)) AS usuario,
      COALESCE(p.nombre, IF(s.id_producto IS NULL, 'Consulta general', CONCAT('Producto #', s.id_producto))) AS producto,
      s.asunto,
      s.descripcion,
      s.fecha,
      COALESCE(s.estado, 'pendiente') AS estado
    FROM solicitudes s
    LEFT JOIN usuarios u ON u.id_usuario = s.id_usuario
    LEFT JOIN productos p ON p.id_producto = s.id_producto
    ORDER BY s.fecha DESC
    `
  );

  return resultado;
}


// =====================================
// ADMIN: CAMBIAR ESTADO DE UNA SOLICITUD
// =====================================

export async function cambiarEstadoSolicitud(
  id_solicitud: number,
  estado: string
) {

  const resultado = await db.execute(
    `
    UPDATE solicitudes
    SET estado = ?
    WHERE id_solicitud = ?
    `,
    [estado, id_solicitud]
  );

  return resultado;
}