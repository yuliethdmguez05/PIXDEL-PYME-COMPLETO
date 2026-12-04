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

export async function actualizarProducto(
  id_producto: number,
  datos: {
    nombre?: string;
    descripcion?: string;
    marca?: string;
    caracteristicas?: string;
    cantidad?: number;
    estado?: string;
    id_categoria?: number;
  }
) {
  const campos: string[] = [];
  const valores: unknown[] = [];

  if (datos.nombre !== undefined) { campos.push("nombre = ?"); valores.push(datos.nombre); }
  if (datos.descripcion !== undefined) { campos.push("descripcion = ?"); valores.push(datos.descripcion); }
  if (datos.marca !== undefined) { campos.push("marca = ?"); valores.push(datos.marca); }
  if (datos.caracteristicas !== undefined) { campos.push("caracteristicas = ?"); valores.push(datos.caracteristicas); }
  if (datos.cantidad !== undefined) { campos.push("cantidad = ?"); valores.push(datos.cantidad); }
  if (datos.estado !== undefined) { campos.push("estado = ?"); valores.push(datos.estado); }
  if (datos.id_categoria !== undefined) { campos.push("id_categoria = ?"); valores.push(datos.id_categoria); }

  if (campos.length === 0) return { affectedRows: 0 };

  valores.push(id_producto);

  return await db.execute(
    `UPDATE productos SET ${campos.join(", ")} WHERE id_producto = ?`,
    valores
  );
}

export async function eliminarProducto(id_producto: number) {
  // Eliminar imágenes primero por FK
  await db.execute(
    `DELETE FROM imagenes_producto WHERE id_producto = ?`,
    [id_producto]
  );
  // Eliminar atributos
  await db.execute(
    `DELETE FROM producto_atributos WHERE id_producto = ?`,
    [id_producto]
  );
  // Eliminar producto
  return await db.execute(
    `DELETE FROM productos WHERE id_producto = ?`,
    [id_producto]
  );
}

export async function obtenerCategorias() {
  return await db.query(`SELECT id_categoria, nombre FROM categorias ORDER BY nombre ASC`);
}


// Obtener tipos de productos para el formulario
export async function obtenerTipos() {
  return await db.query(`
    SELECT id_tipo, nombre, id_categoria
    FROM tipos_productos
    ORDER BY nombre ASC
  `);
}

// Crear un producto y registrar su imagen principal
export async function crearProducto(datos: {
  nombre: string;
  descripcion: string;
  marca: string;
  caracteristicas: string;
  imagen: string;
  cantidad: number;
  estado: string;
  id_categoria: number;
  id_tipo: number;
}) {
  const resultado = await db.execute(
    `
    INSERT INTO productos (
      nombre,
      descripcion,
      marca,
      caracteristicas,
      imagen,
      cantidad,
      estado,
      id_categoria,
      id_tipo
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      datos.nombre,
      datos.descripcion,
      datos.marca,
      datos.caracteristicas,
      datos.imagen,
      datos.cantidad,
      datos.estado,
      datos.id_categoria,
      datos.id_tipo
    ]
  );

  const idProducto = Number(
    (resultado as { lastInsertId: number }).lastInsertId
  );

  await db.execute(
    `
    INSERT INTO imagenes_producto (
      id_producto,
      ruta_imagen,
      es_principal
    )
    VALUES (?, ?, ?)
    `,
    [idProducto, datos.imagen, 1]
  );

  return idProducto;
}

