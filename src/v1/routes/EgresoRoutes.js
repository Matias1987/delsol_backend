const express = require("express");
const EgresoController = require("../../controllers/EgresoController");
const router = express.Router();

// Get all egresos
router.get("/", (req, res) => {
  EgresoController.obtenerEgresos(req, res);
});
router.get("/lista_mes/", (req, res) => {
  EgresoController.obtenerEgresosMesActual(req, res);
});

// Get egreso by ID
router.get("/:id", (req, res) => {
  EgresoController.obtenerEgresoPorId(req, res);
});

// Create new egreso
/*router.post("/", (req, res) => {
    EgresoController.crearEgreso(req, res);
});*/
router.post("/v2/", (req, res) => {
  EgresoController.createEgresoV2(req, res);
});

// Update egreso by ID
router.put("/:id", (req, res) => {
  EgresoController.actualizarEgreso(req, res);
});

// Delete egreso by ID
router.delete("/:id", (req, res) => {
  EgresoController.eliminarEgreso(req, res);
});

module.exports = router;
