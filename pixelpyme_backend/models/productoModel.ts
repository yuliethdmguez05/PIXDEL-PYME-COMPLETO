import db from "../utils/db.ts";

export async function obtenerProductos() {
  const resultado = await db.query(`
    SELECT
      p.id_producto,
      p.nombre,
      p.descripcion,
      p.marca,
      p.caracteristicas,
      p.imagen,
      p.cantidad,
      p.estado,
      p.id_categoria,
      c.nombre AS nombre_categoria
    FROM productos p
    INNER JOIN categorias c
      ON p.id_categoria = c.id_categoria
    ORDER BY p.id_producto ASC
  `);

  const productosConImagenes = await Promise.all(
    resultado.map(async (producto: { id_producto: number }) => {
      const imagenes = await obtenerImagenesProducto(
        Number(producto.id_producto)
      );

      return {
        ...producto,
        imagenes: imagenes.map((imagen: { ruta_imagen: string }) => imagen.ruta_imagen)
      };
    })
  );

  return productosConImagenes;
}

export async function obtenerProductoPorId(id_producto: number) {
  const resultado = await db.query(
    `
    SELECT
      p.id_producto,
      p.nombre,
      p.descripcion,
      p.marca,
      p.caracteristicas,
      p.imagen,
      p.cantidad,
      p.estado,
      p.id_categoria,
      c.nombre AS nombre_categoria
    FROM productos p
    INNER JOIN categorias c
      ON p.id_categoria = c.id_categoria
    WHERE p.id_producto = ?
    `,
    [id_producto]
  );

  return resultado;
}


export async function obtenerAtributosProducto(id_producto: number) {
  const resultado = await db.query(
    `
    SELECT
      a.nombre AS atributo,
      a.unidad,
      pa.valor
    FROM producto_atributos pa
    INNER JOIN atributos a
      ON pa.id_atributo = a.id_atributo
    WHERE pa.id_producto = ?
    ORDER BY a.id_atributo ASC
    `,
    [id_producto]
  );

  return resultado;
}



export async function obtenerImagenesProducto(id_producto: number) {
  const resultado = await db.query(
    `
    SELECT
      id_imagen,
      id_producto,
      ruta_imagen,
      es_principal
    FROM imagenes_producto
    WHERE id_producto = ?
    ORDER BY es_principal DESC, id_imagen ASC
    `,
    [id_producto]
  );

  return resultado;
}
