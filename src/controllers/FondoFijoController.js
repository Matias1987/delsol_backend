const FondoFijoService = require("../services/FondoFijoService");

// Get all FondoFijo
function obtenerFondoFijos(req, res) {
  const {
    params: { idsucursal },
  } = req;
  FondoFijoService.getAllFondoFijo(+idsucursal==0 ? null : idsucursal ,(results) => {
    res.json(results);
  });
}

// Get FondoFijo by ID
function GetOperacionesFF(req, res) {
  const { body } = req;
  FondoFijoService.GetOperacionesFF(body, (result) => {
    // if (err) return res.status(500).json({ error: err.message });
    if (!result) return res.status(404).json({ error: "FondoFijo not found" });
    res.json(result);
  });
}

// Create new FondoFijo
function crearFondoFijo(req, res) {
  FondoFijoService.createFondoFijo(req.body, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json(result);
  });
}

// Create new Gasto
function crearGasto(req, res) {
  FondoFijoService.crearGasto(req.body, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json(result);
  });
}

function getGastosFF(req, res) {
  const {
    params: { idsucursal },
  } = req;
  FondoFijoService.getGastosFF(idsucursal, (response) => {
    console.log(response);
    res.status(201).json(response);
  });
}

function cerrarCajaFF(req, res) {
  const {
    params: { idsucursal },
  } = req;
  FondoFijoService.cerrarCajaFF(idsucursal, (response) => {
    console.log(response);
    res.status(201).json(response);
  });
}

module.exports = {
  obtenerFondoFijos,
  GetOperacionesFF,
  crearFondoFijo,
  crearGasto,
  getGastosFF,
  cerrarCajaFF,
};
