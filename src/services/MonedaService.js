const db = require("../database/Moneda");
const listar = async () => {
  return await db.listar();
};
module.exports = { listar };
