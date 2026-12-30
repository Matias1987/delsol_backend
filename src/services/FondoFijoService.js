const db = require("../database/FondoFijo");

// Create FondoFijo
function createFondoFijo(params, callback) {
  db.create(params, (response) => {
    callback(response);
  });
}

// Get all FondoFijo
async function getAllFondoFijo(data, callback) {
  const response = await db.getAll(data);
  callback(response);
}

function crearGasto(data, callback) {
  db.crearGasto(data, (response) => {
    callback(response);
  });
}

function getGastosFF(data, callback) {
  db.getGastosFF(data, (response) => {
    callback(response);
  });
}

function cerrarCajaFF(data, callback) {
  db.cerrarFF(data, (response) => {
    callback(response);
  });
}

module.exports = {
  createFondoFijo,
  getAllFondoFijo,
  crearGasto,
  getGastosFF,
  cerrarCajaFF,
};
