const db = require("../database/MovimientoStock");
export const registrarMovimiento = async (data) => {
  return await db.registrarMovimientos(data);
};


/**
 *
 * includes filters:
 * sucursal, idcodigo, fecha_desde, fecha_hasta, etc...
 */
export const listar = async (data) => {
  return await db.listar(data);
};
