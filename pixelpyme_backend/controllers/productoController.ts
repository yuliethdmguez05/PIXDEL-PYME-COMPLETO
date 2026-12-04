import { Context, RouterContext } from "@oak/oak";

import {
  obtenerProductos,
  obtenerProductoPorId,
  obtenerAtributosProducto,
  obtenerImagenesProducto,
  actualizarProducto,
  eliminarProducto,
  obtenerCategorias,
  crearProducto,
  obtenerTipos,
} from "../models/productoModel.ts";

export async function listarProductos(ctx: Context) {
  try {
    const productos = await obtenerProductos();
    ctx.response.status = 200;
    ctx.response.body = productos;
  } catch (error) {
    console.error("Error al obtener productos:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al obtener los productos" };
  }
}

export async function buscarProductoPorId(
  ctx: RouterContext<"/api/productos/:id">,
) {
  try {
    const id = Number(ctx.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "ID de producto inválido" };
      return;
    }

    const productos = await obtenerProductoPorId(id);

    if (productos.length === 0) {
      ctx.response.status = 404;
      ctx.response.body = { mensaje: "Producto no encontrado" };
      return;
    }

    const atributos = await obtenerAtributosProducto(id);
    const imagenes = await obtenerImagenesProducto(id);

    ctx.response.status = 200;
    ctx.response.body = {
      ...productos[0],
      atributos,
      imagenes,
    };
  } catch (error) {
    console.error("Error al obtener producto:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al obtener el producto" };
  }
}

export async function editarProducto(
  ctx: RouterContext<"/api/productos/:id">,
) {
  try {
    const id = Number(ctx.params?.id);

    if (!Number.isInteger(id) || id <= 0) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "ID de producto inválido" };
      return;
    }

    const body = await ctx.request.body.json();
    const resultado = await actualizarProducto(id, body);

    if ((resultado as { affectedRows?: number }).affectedRows === 0) {
      ctx.response.status = 404;
      ctx.response.body = { mensaje: "Producto no encontrado o sin cambios" };
      return;
    }

    ctx.response.status = 200;
    ctx.response.body = { mensaje: "Producto actualizado correctamente" };
  } catch (error) {
    console.error("Error al editar producto:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al editar el producto" };
  }
}

export async function borrarProducto(
  ctx: RouterContext<"/api/productos/:id">,
) {
  try {
    const id = Number(ctx.params?.id);

    if (!Number.isInteger(id) || id <= 0) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "ID de producto inválido" };
      return;
    }

    await eliminarProducto(id);

    ctx.response.status = 200;
    ctx.response.body = { mensaje: "Producto eliminado correctamente" };
  } catch (error) {
    console.error("Error al eliminar producto:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al eliminar el producto" };
  }
}

export async function listarCategorias(ctx: Context) {
  try {
    const categorias = await obtenerCategorias();
    ctx.response.status = 200;
    ctx.response.body = categorias;
  } catch (error) {
    console.error("Error al obtener categorías:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al obtener categorías" };
  }
}

// Listar tipos de productos
export async function listarTipos(ctx: Context) {
  try {
    const tipos = await obtenerTipos();
    ctx.response.status = 200;
    ctx.response.body = tipos;
  } catch (error) {
    console.error("Error al obtener tipos:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al obtener tipos de productos" };
  }
}

// Crear producto con imagen
export async function agregarProducto(ctx: Context) {
  let rutaArchivo: URL | null = null;

  try {
    const formData = await ctx.request.body.formData();

    const nombre = String(formData.get("nombre") ?? "").trim();
    const descripcion = String(formData.get("descripcion") ?? "").trim();
    const marca = String(formData.get("marca") ?? "").trim();
    const caracteristicas = String(formData.get("caracteristicas") ?? "").trim();
    const cantidad = Number(formData.get("cantidad"));
    const estado = String(formData.get("estado") ?? "disponible");
    const id_categoria = Number(formData.get("id_categoria"));
    const id_tipo = Number(formData.get("id_tipo"));

    const archivo = formData.get("imagen");

    if (!nombre || !descripcion) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "Completa los campos obligatorios." };
      return;
    }

    if (
      !Number.isInteger(cantidad) ||
      cantidad < 0 ||
      !Number.isInteger(id_categoria) ||
      id_categoria <= 0 ||
      !Number.isInteger(id_tipo) ||
      id_tipo <= 0
    ) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "Revisa la cantidad, categoría y tipo." };
      return;
    }

    if (!["disponible", "reservado", "vendido"].includes(estado)) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "El estado del producto no es válido." };
      return;
    }

    if (!(archivo instanceof File) || archivo.size === 0) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "Selecciona una imagen para el producto." };
      return;
    }

    const extensiones: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = extensiones[archivo.type];

    if (!extension) {
      ctx.response.status = 400;
      ctx.response.body = {
        mensaje: "Solo se permiten imágenes JPG, PNG o WEBP.",
      };
      return;
    }

    if (archivo.size > 5 * 1024 * 1024) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "La imagen no puede superar los 5 MB." };
      return;
    }

    // Carpeta pública de imágenes del frontend
    const carpetaImagenes = new URL(
      "../../pixelpyme_frontend/public/img/",
      import.meta.url,
    );

    await Deno.mkdir(carpetaImagenes, { recursive: true });

    const nombreArchivo = `${crypto.randomUUID()}.${extension}`;
    rutaArchivo = new URL(nombreArchivo, carpetaImagenes);

    await Deno.writeFile(
      rutaArchivo,
      new Uint8Array(await archivo.arrayBuffer()),
    );

    const rutaPublica = `/img/${nombreArchivo}`;

    const idProducto = await crearProducto({
      nombre,
      descripcion,
      marca,
      caracteristicas,
      imagen: rutaPublica,
      cantidad,
      estado,
      id_categoria,
      id_tipo,
    });

    ctx.response.status = 201;
    ctx.response.body = {
      mensaje: "Producto agregado correctamente.",
      id_producto: idProducto,
      imagen: rutaPublica,
    };
  } catch (error) {
    console.error("Error al agregar producto:", error);

    if (rutaArchivo) {
      try {
        await Deno.remove(rutaArchivo);
      } catch (errorEliminar) {
        console.error("No se pudo eliminar la imagen temporal:", errorEliminar);
      }
    }

    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al agregar el producto." };
  }
}
