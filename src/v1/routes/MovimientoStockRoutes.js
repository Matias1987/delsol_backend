const express = require("express");
const controller = require("../../controllers/MovimientoStockController");
const router = express.Router();

router.get("/listar", (req, res) => {
  controller.listarMovimientos(req, res);
});

router.post("/registrar", (req, res) => {
  controller.registrarMovimiento(req, res);
});

module.exports = router;