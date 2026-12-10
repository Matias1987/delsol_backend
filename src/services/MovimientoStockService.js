const db = require("../database/MovimientoStock");

const registrarMovimiento = async (data) => {
  return await db.registrarMovimientos(data);
};

/**
 *
 * includes filters:
 * sucursal, idcodigo, fecha_desde, fecha_hasta, etc...
 */
const listar = async (data) => {
  return await db.listar(data);
};

module.exports = {
  registrarMovimiento,
  listar,
};
