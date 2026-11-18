import client from "../utils/db.ts";
import { Context } from "@oak/oak";
import { VerificarToken } from "../utils/jwt.ts";
export const crearFactura = async (ctx: any) => {
  const f = await ctx.request.body.json();

  if (f.tipo === "credito") {
  if (!(f.abono_inicial > 0) || !(f.valor_cuota > 0) || !(f.numero_cuotas > 0)) {
    ctx.response.status = 400;
    ctx.response.body = {
      Message: "En una factura a crédito debes indicar abono inicial, número de cuotas y valor de cada cuota",
    };
    return;
  }
}

  const subtotal = f.detalle.reduce(
    (suma: number, fila: any) => suma + fila.valor_total,
    0,
  );

 await client.transaction(async (conn) => {
  const r = await conn.execute(
    `INSERT INTO facturas (id_usuario, tipo, numero_factura, fecha_factura,
      fecha_vencimiento, codeudor, direccion, subtotal, total, contenido,
      abono_inicial, valor_cuota, numero_cuotas)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [f.id_usuario, f.tipo, f.numero_factura, f.fecha_factura,
     f.fecha_vencimiento, f.codeudor, f.direccion, subtotal, subtotal, f.contenido,
     f.abono_inicial ?? 0, f.valor_cuota ?? 0, f.numero_cuotas ?? 0],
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

export const facturasDeCliente = async (ctx: any) => {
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
            (f.valor_cuota * f.numero_cuotas) - COALESCE(SUM(p.valor), 0) AS saldo
     FROM facturas f
     LEFT JOIN pagos p ON p.id_factura = f.id_factura
     WHERE f.id_usuario = ?
     GROUP BY f.id_factura
     ORDER BY f.creado_en DESC`,
    [idUsuario],
  );

  ctx.response.body = filas;
};
export const miFactura = async (ctx: any) => {
  const cabecera = ctx.request.headers.get("Authorization");

  if (!cabecera || !cabecera.startsWith("Bearer ")) {
    ctx.response.status = 401;
    ctx.response.body = { Message: "Debes iniciar sesión" };
    return;
  }

  let idUsuario: number;
  let rolUsuario: string;
  try {
    const datos = await VerificarToken(cabecera.replace("Bearer ", ""));
    console.log("TOKEN:", datos);
    idUsuario = Number(datos.id);
    rolUsuario = (datos as any).rol;
  } catch {
    ctx.response.status = 401;
    ctx.response.body = { Message: "Sesión inválida" };
    return;
  }

  let filas;

  // SI ES ADMINISTRADOR, puede ver cualquier factura sin filtrar por id_usuario
const rol = String(rolUsuario ?? "").toLowerCase();

if (rol === "admin" || rol === "administrador") {
    filas = await client.query(
      `SELECT * FROM facturas WHERE id_factura = ?`,
      [ctx.params.id],
    );
  } else {
    // SI ES CLIENTE NORMAL, solo ve las suyas
    filas = await client.query(
      `SELECT * FROM facturas WHERE id_factura = ? AND id_usuario = ?`,
      [ctx.params.id, idUsuario],
    );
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

export const todasLasFacturas = async (ctx: any) => {
  const filas = await client.query(
    `SELECT f.id_factura, f.numero_factura, f.tipo, f.fecha_factura, f.total,
            f.valor_cuota, f.numero_cuotas,
            CONCAT(u.nombres, ' ', u.apellidos) AS cliente,
            COUNT(p.id_pago) AS cuotas_pagadas,
            COALESCE(SUM(p.valor), 0) AS abonado,
            (f.valor_cuota * f.numero_cuotas) - COALESCE(SUM(p.valor), 0) AS saldo
     FROM facturas f
     JOIN usuarios u ON u.id_usuario = f.id_usuario
     LEFT JOIN pagos p ON p.id_factura = f.id_factura
     GROUP BY f.id_factura
     ORDER BY f.creado_en DESC`,
  );

  ctx.response.body = filas;
};

