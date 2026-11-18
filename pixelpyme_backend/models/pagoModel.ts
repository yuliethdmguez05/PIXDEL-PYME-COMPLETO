import db from "../utils/db.ts";

const CONSULTA_SALDO = `
  SELECT
    f.numero_cuotas,
    COUNT(p.id_pago) AS cuotas_pagadas,
    f.valor_cuota * f.numero_cuotas AS total_cuotas,
    COALESCE(SUM(p.valor), 0) AS abonado,
    f.valor_cuota * f.numero_cuotas - COALESCE(SUM(p.valor), 0) AS saldo
  FROM facturas f
  LEFT JOIN pagos p ON p.id_factura = f.id_factura
  WHERE f.id_factura = ?
  GROUP BY f.id_factura
`;

export const insertarPago = async (
  id_factura: number,
  valor: number,
  metodo: string,
  comprobante: string | null,
  numero_cuota: number,
) => {
  await db.execute(
    "INSERT INTO pagos (id_factura, valor, metodo, comprobante, numero_cuota) VALUES (?, ?, ?, ?, ?)",
    [id_factura, valor, metodo, comprobante, numero_cuota],
  );
};

export const cuotaYaPagada = async (
  id_factura: number,
  numero_cuota: number,
): Promise<boolean> => {
  const filas = await db.query(
    "SELECT id_pago FROM pagos WHERE id_factura = ? AND numero_cuota = ?",
    [id_factura, numero_cuota],
  );
  return filas.length > 0;
};

export const obtenerSaldo = async (id_factura: number) => {
  const resultado = await db.query(CONSULTA_SALDO, [id_factura]);
  const fila = resultado[0];
  return {
    numero_cuotas: Number(fila.numero_cuotas),
    cuotas_pagadas: Number(fila.cuotas_pagadas),
    saldo: Number(fila.saldo),
  };
};