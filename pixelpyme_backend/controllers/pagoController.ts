import { insertarPago, obtenerSaldo, cuotaYaPagada } from "../models/pagoModel.ts";
import { VerificarToken } from "../utils/jwt.ts";

// deno-lint-ignore no-explicit-any
export const registrarPago = async (ctx: any) => {
  try {
    const cabecera = ctx.request.headers.get("Authorization");
    if (!cabecera || !cabecera.startsWith("Bearer ")) {
      ctx.response.status = 401;
      ctx.response.body = { mensaje: "Debes iniciar sesión" };
      return;
    }

    // deno-lint-ignore no-explicit-any
    let datos: any;
    try {
      datos = await VerificarToken(cabecera.replace("Bearer ", ""));
    } catch {
      ctx.response.status = 401;
      ctx.response.body = { mensaje: "Sesión inválida" };
      return;
    }

    const rol = String(datos.rol ?? "").toLowerCase();
    if (rol !== "admin" && rol !== "administrador") {
      ctx.response.status = 403;
      ctx.response.body = { mensaje: "Solo el administrador puede registrar pagos" };
      return;
    }

    const { id_factura, numero_cuota, valor, metodo, comprobante } =
      await ctx.request.body.json();

    if (!id_factura || !numero_cuota || !valor) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "Faltan datos del pago" };
      return;
    }

    if (await cuotaYaPagada(id_factura, numero_cuota)) {
      ctx.response.status = 400;
      ctx.response.body = { mensaje: "Esa cuota ya fue pagada" };
      return;
    }

    await insertarPago(id_factura, valor, metodo ?? "Efectivo", comprobante ?? null, numero_cuota);
    const { saldo, cuotas_pagadas, numero_cuotas } = await obtenerSaldo(id_factura);

    const mensaje = saldo > 0
      ? `Registramos el pago de la cuota ${numero_cuota} de ${numero_cuotas}. Saldo pendiente: $${saldo}.`
      : `Registramos la última cuota. La compra quedó totalmente pagada.`;

    ctx.response.status = 201;
    ctx.response.body = { mensaje, saldo, cuotas_pagadas };
  } catch (error) {
    console.error("Error al registrar el pago:", error);
    ctx.response.status = 500;
    ctx.response.body = { mensaje: "Error al registrar el pago" };
  }
};