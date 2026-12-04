import client from "../utils/db.ts";
import { Context, RouterContext } from "@oak/oak";
import { VerificarToken } from "../utils/jwt.ts";

interface FilaFacturaRow {
  numero_factura?: string;
  id_factura?: number;
  contenido?: string;
}

interface DetalleFactura {
  cantidad: number;
  detalle: string;
  valor_total: number;
}

interface PayloadFactura {
  id_usuario: number;
  tipo: string;
  numero_factura?: string;
  fecha_factura: string;
  fecha_vencimiento: string | null;
  codeudor?: string;
  direccion?: string;
  detalle: DetalleFactura[];
  contenido?: string;
  abono_inicial?: number;
  valor_cuota?: number;
  numero_cuotas?: number;
}

interface TokenPayload {
  id?: number | string;
  rol?: string;
}

export const siguienteNumeroFactura = async (ctx: Context) => {
  try {
    const filas = (await client.query(
      `SELECT numero_factura, id_factura FROM facturas ORDER BY id_factura DESC LIMIT 1`,
    )) as FilaFacturaRow[];

    let siguiente = 1;

    if (filas && filas.length > 0) {
      const ultimo = filas[0];
      const soloDigitos = String(ultimo.numero_factura || "").replace(/\D/g, "");
      const num = parseInt(soloDigitos, 10);
      if (!isNaN(num) && num > 0) {
        siguiente = num + 1;
      } else {
        siguiente = Number(ultimo.id_factura || 0) + 1;
      }
    }

    const consecutivo = String(siguiente).padStart(4, "0");

    ctx.response.status = 200;
    ctx.response.body = {
      siguienteNumero: consecutivo,
      numero: siguiente,
    };
  } catch (error) {
    console.error("Error al calcular el siguiente número de factura:", error);
    ctx.response.status = 500;
    ctx.response.body = { siguienteNumero: "0001", numero: 1 };
  }
};

export const crearFactura = async (ctx: Context) => {
  const f = (await ctx.request.body.json()) as PayloadFactura;

  if (f.tipo === "credito") {
    const abonoInicial = Number(f.abono_inicial ?? 0);
    const valorCuota = Number(f.valor_cuota ?? 0);
    const numeroCuotas = Number(f.numero_cuotas ?? 0);
    if (!(abonoInicial > 0) || !(valorCuota > 0) || !(numeroCuotas > 0)) {
      ctx.response.status = 400;
      ctx.response.body = {
        Message: "En una factura a crédito debes indicar abono inicial, número de cuotas y valor de cada cuota",
      };
      return;
    }
  }

  let numeroFactura = String(f.numero_factura || "").trim();
  if (!numeroFactura) {
    const ultimas = (await client.query(
      `SELECT numero_factura, id_factura FROM facturas ORDER BY id_factura DESC LIMIT 1`,
    )) as FilaFacturaRow[];
    let sig = 1;
    if (ultimas && ultimas.length > 0) {
      const num = parseInt(String(ultimas[0].numero_factura || "").replace(/\D/g, ""), 10);
      sig = !isNaN(num) && num > 0 ? num + 1 : Number(ultimas[0].id_factura || 0) + 1;
    }
    numeroFactura = String(sig).padStart(4, "0");
  }

  const subtotal = f.detalle.reduce(
    (suma: number, fila: DetalleFactura) => suma + fila.valor_total,
    0,
  );

  const abonoInicial = Number(f.abono_inicial ?? 0);
  const valorCuota = Number(f.valor_cuota ?? 0);
  const numeroCuotas = Number(f.numero_cuotas ?? 0);
  const totalCredito = abonoInicial + valorCuota * numeroCuotas;
  const totalCalculado =
    f.tipo === "credito" && totalCredito > 0 ? totalCredito : subtotal;

  await client.transaction(async (conn) => {
    const r = await conn.execute(
      `INSERT INTO facturas (id_usuario, tipo, numero_factura, fecha_factura,
        fecha_vencimiento, codeudor, direccion, subtotal, total, contenido,
        abono_inicial, valor_cuota, numero_cuotas)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.id_usuario, f.tipo, numeroFactura, f.fecha_factura,
       f.fecha_vencimiento, f.codeudor, f.direccion, subtotal, totalCalculado, f.contenido,
       abonoInicial, valorCuota, numeroCuotas],
    );

    for (const fila of f.detalle) {
      await conn.execute(
        `INSERT INTO factura_detalle (id_factura, cantidad, detalle, valor_total)
         VALUES (?, ?, ?, ?)`,
        [r.lastInsertId, fila.cantidad, fila.detalle, fila.valor_total],
      );
    }
  });

  ctx.response.status = 201;
  ctx.response.body = { ok: true };
};

export const facturasDeCliente = async (ctx: RouterContext<"/clientes/:id/facturas">) => {
  const filas = await client.query(
    `SELECT * FROM facturas WHERE id_usuario = ? ORDER BY creado_en DESC`,
    [ctx.params.id],
  );
  ctx.response.body = filas;
};

export const misFacturas = async (ctx: Context) => {
  const cabecera = ctx.request.headers.get("Authorization");

  if (!cabecera || !cabecera.startsWith("Bearer ")) {
    ctx.response.status = 401;
    ctx.response.body = { Message: "Debes iniciar sesión" };
    return;
  }

  const token = cabecera.replace("Bearer ", "");

  let idUsuario: number;
  try {
    const datos = await VerificarToken(token);
    idUsuario = Number(datos.id);
  } catch {
    ctx.response.status = 401;
    ctx.response.body = { Message: "Sesión inválida" };
    return;
  }

  const filas = await client.query(
    `SELECT f.*,
            COUNT(p.id_pago) AS cuotas_pagadas,
            COALESCE(SUM(p.valor), 0) AS abonado,
            (f.valor_cuota * f.numero_cuotas) - COALESCE(SUM(p.valor), 0) AS saldo,
            (f.contenido LIKE '%"sello_cancelado":true%') AS tiene_sello
     FROM facturas f
     LEFT JOIN pagos p ON p.id_factura = f.id_factura
     WHERE f.id_usuario = ?
     GROUP BY f.id_factura
     ORDER BY f.creado_en DESC`,
    [idUsuario],
  );

  ctx.response.body = filas;
};

export const miFactura = async (ctx: RouterContext<"/mis-facturas/:id">) => {
  const cabecera = ctx.request.headers.get("Authorization");

  if (!cabecera || !cabecera.startsWith("Bearer ")) {
    ctx.response.status = 401;
    ctx.response.body = { Message: "Debes iniciar sesión" };
    return;
  }

  let idUsuario: number;
  let rolUsuario: string;
  try {
    const datos = (await VerificarToken(cabecera.replace("Bearer ", ""))) as TokenPayload;
    idUsuario = Number(datos.id);
    rolUsuario = String(datos.rol ?? "");
  } catch {
    ctx.response.status = 401;
    ctx.response.body = { Message: "Sesión inválida" };
    return;
  }

  let filas: Record<string, unknown>[];

  // SI ES ADMINISTRADOR, puede ver cualquier factura sin filtrar por id_usuario
  const rol = String(rolUsuario ?? "").toLowerCase();

  if (rol === "admin" || rol === "administrador") {
    filas = (await client.query(
      `SELECT * FROM facturas WHERE id_factura = ?`,
      [ctx.params.id],
    )) as Record<string, unknown>[];
  } else {
    // SI ES CLIENTE NORMAL, solo ve las suyas
    filas = (await client.query(
      `SELECT * FROM facturas WHERE id_factura = ? AND id_usuario = ?`,
      [ctx.params.id, idUsuario],
    )) as Record<string, unknown>[];
  }

  if (filas.length === 0) {
    ctx.response.status = 404;
    ctx.response.body = { Message: "Factura no encontrada" };
    return;
  }

  const pagos = await client.query(
    `SELECT numero_cuota, valor,
            DATE_FORMAT(fecha_pago, '%d/%m/%Y') AS fecha
     FROM pagos
     WHERE id_factura = ? AND numero_cuota IS NOT NULL`,
    [ctx.params.id],
  );

  ctx.response.body = { ...filas[0], pagos };
};

export const todasLasFacturas = async (ctx: Context) => {
  const filas = await client.query(
    `SELECT f.id_factura, f.numero_factura, f.tipo, f.fecha_factura, f.total,
            f.valor_cuota, f.numero_cuotas,
            CONCAT(u.nombres, ' ', u.apellidos) AS cliente,
            COUNT(p.id_pago) AS cuotas_pagadas,
            COALESCE(SUM(p.valor), 0) AS abonado,
            (f.valor_cuota * f.numero_cuotas) - COALESCE(SUM(p.valor), 0) AS saldo,
            (f.contenido LIKE '%"sello_cancelado":true%') AS tiene_sello
     FROM facturas f
     JOIN usuarios u ON u.id_usuario = f.id_usuario
     LEFT JOIN pagos p ON p.id_factura = f.id_factura
     GROUP BY f.id_factura
     ORDER BY f.creado_en DESC`,
  );

  ctx.response.body = filas;
};

export const ponerSelloFactura = async (ctx: RouterContext<"/facturas/:id/sello">) => {
  try {
    const idFactura = Number(ctx.params.id);
    if (!idFactura) {
      ctx.response.status = 400;
      ctx.response.body = { Message: "ID de factura inválido" };
      return;
    }

    const filas = (await client.query(
      `SELECT contenido FROM facturas WHERE id_factura = ?`,
      [idFactura],
    )) as FilaFacturaRow[];

    if (!filas || filas.length === 0) {
      ctx.response.status = 404;
      ctx.response.body = { Message: "Factura no encontrada" };
      return;
    }

    let datos: Record<string, unknown> = {};
    try {
      if (filas[0].contenido) {
        datos = JSON.parse(filas[0].contenido);
      }
    } catch {
      datos = {};
    }

    const hoy = new Date();
    const fechaSello = `${String(hoy.getDate()).padStart(2, "0")}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;

    datos.sello_cancelado = true;
    datos.fecha_sello = fechaSello;

    await client.execute(
      `UPDATE facturas SET contenido = ? WHERE id_factura = ?`,
      [JSON.stringify(datos), idFactura],
    );

    ctx.response.status = 200;
    ctx.response.body = {
      ok: true,
      sello_cancelado: true,
      fecha_sello: fechaSello,
    };
  } catch (error) {
    console.error("Error al poner sello en factura:", error);
    ctx.response.status = 500;
    ctx.response.body = { Message: "No se pudo poner el sello en la factura" };
  }
};

interface ProductoInventarioRow {
  id_producto: number;
  nombre: string;
  marca: string | null;
  categoria: string | null;
  stock_actual: number;
  estado: string;
}

interface VentaFacturaRow {
  id_factura: number;
  numero_factura: string;
  tipo: string;
  fecha_factura: string;
  subtotal: number | string;
  total: number | string;
  abono_inicial: number | string;
  valor_cuota: number | string;
  numero_cuotas: number | string;
  cliente: string;
  cuotas_pagadas: number | string;
  abonado: number | string;
  tiene_sello: number | boolean;
}

interface VentaDetalleRow {
  id_factura: number;
  cantidad: number | string;
  detalle: string;
  valor_total: number | string;
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export const obtenerVentasInventario = async (ctx: Context) => {
  try {
    const [productosRows, facturasRows, detallesRows] = await Promise.all([
      client.query(
        `SELECT p.id_producto, p.nombre, p.marca,
                COALESCE(c.nombre, 'Sin categoría') AS categoria,
                COALESCE(p.cantidad, 0) AS stock_actual,
                COALESCE(p.estado, 'disponible') AS estado
         FROM productos p
         LEFT JOIN categorias c ON c.id_categoria = p.id_categoria
         ORDER BY p.id_producto ASC`,
      ) as Promise<ProductoInventarioRow[]>,
      client.query(
        `SELECT f.id_factura, f.numero_factura, f.tipo, f.fecha_factura,
                COALESCE(f.subtotal, 0) AS subtotal,
                COALESCE(f.total, 0) AS total,
                COALESCE(f.abono_inicial, 0) AS abono_inicial,
                COALESCE(f.valor_cuota, 0) AS valor_cuota,
                COALESCE(f.numero_cuotas, 0) AS numero_cuotas,
                CONCAT(u.nombres, ' ', u.apellidos) AS cliente,
                COUNT(p.id_pago) AS cuotas_pagadas,
                COALESCE(SUM(p.valor), 0) AS abonado,
                (f.contenido LIKE '%"sello_cancelado":true%') AS tiene_sello
         FROM facturas f
         JOIN usuarios u ON u.id_usuario = f.id_usuario
         LEFT JOIN pagos p ON p.id_factura = f.id_factura
         GROUP BY f.id_factura
         ORDER BY f.fecha_factura DESC, f.id_factura DESC`,
      ) as Promise<VentaFacturaRow[]>,
      client.query(
        `SELECT id_factura, COALESCE(cantidad, 0) AS cantidad,
                COALESCE(detalle, '') AS detalle,
                COALESCE(valor_total, 0) AS valor_total
         FROM factura_detalle`,
      ) as Promise<VentaDetalleRow[]>,
    ]);

    const detallesPorFactura = new Map<number, { cantidad: number; detalle: string; valor_total: number }[]>();
    for (const d of detallesRows) {
      const idF = Number(d.id_factura);
      const lista = detallesPorFactura.get(idF) ?? [];
      lista.push({
        cantidad: Number(d.cantidad || 0),
        detalle: String(d.detalle || "").trim(),
        valor_total: Number(d.valor_total || 0),
      });
      detallesPorFactura.set(idF, lista);
    }

    const fechaPorFactura = new Map<number, string>();
    let totalFacturado = 0;
    let ingresosRecaudados = 0;
    let saldoPorCobrar = 0;
    let ventasSelladas = 0;

    const desgloseModalidad: Record<
      string,
      { cantidad: number; facturado: number; recaudado: number; saldo: number }
    > = {
      contado: { cantidad: 0, facturado: 0, recaudado: 0, saldo: 0 },
      credito: { cantidad: 0, facturado: 0, recaudado: 0, saldo: 0 },
      separe: { cantidad: 0, facturado: 0, recaudado: 0, saldo: 0 },
    };

    const ventas = facturasRows.map((f) => {
      const idF = Number(f.id_factura);
      const tipo = String(f.tipo || "contado").toLowerCase();
      const subtotal = Number(f.subtotal || 0);
      const total = Number(f.total || subtotal || 0);
      const abonoInicial = Number(f.abono_inicial || 0);
      const abonadoCuotas = Number(f.abonado || 0);
      const valorCuota = Number(f.valor_cuota || 0);
      const numCuotas = Number(f.numero_cuotas || 0);
      const tieneSello = Boolean(Number(f.tiene_sello));

      const recaudado = tipo === "contado" ? total : abonoInicial + abonadoCuotas;
      let saldoPendiente = 0;
      if (tipo === "credito" || (tipo === "separe" && numCuotas > 0)) {
        saldoPendiente = Math.max(0, valorCuota * numCuotas - abonadoCuotas);
      } else if (tipo === "separe") {
        saldoPendiente = Math.max(0, total - recaudado);
      }

      const items = detallesPorFactura.get(idF) ?? [];
      const unidadesTotales = items.reduce((acc, it) => acc + it.cantidad, 0);
      const fechaStr = String(f.fecha_factura || "").slice(0, 10);
      fechaPorFactura.set(idF, fechaStr);

      totalFacturado += total;
      ingresosRecaudados += recaudado;
      saldoPorCobrar += saldoPendiente;
      if (tieneSello) ventasSelladas += 1;

      if (!desgloseModalidad[tipo]) {
        desgloseModalidad[tipo] = { cantidad: 0, facturado: 0, recaudado: 0, saldo: 0 };
      }
      desgloseModalidad[tipo].cantidad += 1;
      desgloseModalidad[tipo].facturado += total;
      desgloseModalidad[tipo].recaudado += recaudado;
      desgloseModalidad[tipo].saldo += saldoPendiente;

      return {
        id_factura: idF,
        numero_factura: f.numero_factura,
        tipo,
        fecha_factura: fechaStr,
        cliente: f.cliente,
        subtotal,
        total,
        abono_inicial: abonoInicial,
        abonado_cuotas: abonadoCuotas,
        recaudado,
        saldo_pendiente: saldoPendiente,
        cuotas_pagadas: Number(f.cuotas_pagadas || 0),
        numero_cuotas: numCuotas,
        tiene_sello: tieneSello,
        unidades_totales: unidadesTotales,
        items,
      };
    });

    const productosOrdenadosMatch = [...productosRows].sort(
      (a, b) => normalizarTexto(b.nombre).length - normalizarTexto(a.nombre).length,
    );

    const acumuladoProducto = new Map<
      number,
      { unidades_vendidas: number; ingresos_generados: number; ultima_venta: string }
    >();

    let totalUnidadesVendidas = 0;
    for (const d of detallesRows) {
      const cantidad = Number(d.cantidad || 0);
      const valorTotal = Number(d.valor_total || 0);
      totalUnidadesVendidas += cantidad;

      const detalleNorm = normalizarTexto(String(d.detalle || ""));
      if (!detalleNorm) continue;

      const productoCoincidente = productosOrdenadosMatch.find((p) => {
        const nomNorm = normalizarTexto(p.nombre);
        return nomNorm.length > 0 &&
          (detalleNorm === nomNorm || detalleNorm.includes(nomNorm) || nomNorm.includes(detalleNorm));
      });

      if (productoCoincidente) {
        const actual = acumuladoProducto.get(Number(productoCoincidente.id_producto)) ?? {
          unidades_vendidas: 0,
          ingresos_generados: 0,
          ultima_venta: "",
        };
        actual.unidades_vendidas += cantidad;
        actual.ingresos_generados += valorTotal;
        const fechaVenta = fechaPorFactura.get(Number(d.id_factura)) ?? "";
        if (fechaVenta && fechaVenta > actual.ultima_venta) {
          actual.ultima_venta = fechaVenta;
        }
        acumuladoProducto.set(Number(productoCoincidente.id_producto), actual);
      }
    }

    let stockTotalDisponible = 0;
    let productosStockBajo = 0;

    const inventario = productosRows.map((p) => {
      const idProd = Number(p.id_producto);
      const stockActual = Number(p.stock_actual || 0);
      const estadoNorm = String(p.estado || "disponible").toLowerCase();
      stockTotalDisponible += stockActual;
      if (stockActual <= 2 && estadoNorm !== "vendido") {
        productosStockBajo += 1;
      }
      const stats = acumuladoProducto.get(idProd) ?? {
        unidades_vendidas: 0,
        ingresos_generados: 0,
        ultima_venta: "",
      };

      return {
        id_producto: idProd,
        nombre: p.nombre,
        marca: p.marca ?? "PixelPyme",
        categoria: p.categoria ?? "Sin categoría",
        stock_actual: stockActual,
        estado: estadoNorm,
        unidades_vendidas: stats.unidades_vendidas,
        ingresos_generados: stats.ingresos_generados,
        ultima_venta: stats.ultima_venta || null,
      };
    });

    ctx.response.status = 200;
    ctx.response.body = {
      resumen: {
        total_facturado: totalFacturado,
        ingresos_recaudados: ingresosRecaudados,
        saldo_por_cobrar: saldoPorCobrar,
        total_ventas: ventas.length,
        ventas_selladas: ventasSelladas,
        total_unidades_vendidas: totalUnidadesVendidas,
        stock_total_disponible: stockTotalDisponible,
        productos_stock_bajo: productosStockBajo,
        total_productos: inventario.length,
      },
      desglose_modalidad: desgloseModalidad,
      inventario,
      ventas,
    };
  } catch (error) {
    console.error("Error al consultar ventas e inventario:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "No se pudo consultar el registro de ventas e inventario" };
  }
};

