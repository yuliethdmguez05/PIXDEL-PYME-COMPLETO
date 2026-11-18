
import db from "../utils/db.ts";

// Consultar los favoritos de un usuario
export async function obtenerFavoritos(id_usuario: number) {
  return await db.query(
    `SELECT
        p.id_producto,
        p.nombre,
        p.descripcion,
        p.marca,
        p.imagen,
        p.estado,
        f.fecha_agregado
     FROM favoritos f
     INNER JOIN productos p
       ON f.id_producto = p.id_producto
     WHERE f.id_usuario = ?
     ORDER BY f.fecha_agregado DESC`,
    [id_usuario],
  );
}

// Agregar un producto a favoritos
export async function agregarFavorito(
  id_usuario: number,
  id_producto: number,
) {
  return await db.query(
    `INSERT IGNORE INTO favoritos (id_usuario, id_producto)
     VALUES (?, ?)`,
    [id_usuario, id_producto],
  );
}

// Eliminar un producto de favoritos
export async function eliminarFavorito(
  id_usuario: number,
  id_producto: number,
) {
  return await db.query(
    `DELETE FROM favoritos
     WHERE id_usuario = ? AND id_producto = ?`,
    [id_usuario, id_producto],
  );
}
