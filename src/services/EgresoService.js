const Egreso = require("../database/Egreso");

// Create egreso

/*function createEgreso(params, callback) {
    Egreso.createEgreso(params, callback);
}*/

// Get all egresos
function getAllEgresos(callback) {
  Egreso.getEgresoList(callback);
}

function getEgresosV2(data, callback) {
  Egreso.listar_v2(data, (response) => {
    callback(response);
  });
}

function formatDate(date) {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

async function listarMes({ fk_motivo = null } = {}, callback) {
  const hoy = new Date();

  const fechaDesde = formatDate(new Date(hoy.getFullYear(), hoy.getMonth(), 1));

  const fechaHasta = formatDate(
    new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0),
  );
  /*
  return await db.listar({
    fechaDesde,
    fechaHasta,
    fk_motivo,
  });*/

  Egreso.listar_v2(
    {
      fechaDesde,
      fechaHasta,
      fk_motivo,
    },
    (response) => { 
       
      callback(response);
    },
  );
}

// Get egreso by ID
function getEgresoById(params, callback) {
  Egreso.getById(params.id, callback);
}

// Update egreso
function updateEgreso(params, callback) {
  Egreso.update(params.id, params.data, callback);
}

// Delete egreso
function deleteEgreso(params, callback) {
  Egreso.delete(params.id, callback);
}

function createEgresoV2(params, callback) {
  Egreso.createEgresoV2(params, callback);
}

module.exports = {
  //createEgreso,
  getAllEgresos,
  getEgresoById,
  updateEgreso,
  deleteEgreso,
  createEgresoV2,
  getEgresosV2,
  listarMes,
};
