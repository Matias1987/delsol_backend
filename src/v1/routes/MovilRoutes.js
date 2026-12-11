const express = require("express");
const controller = require("../../controllers/MovilController");
const router = express.Router();

router.post("/add/", (req, res) => {
  controller.insert(req, res);
});

router.get("/sucursales/", (req, res) => {
  controller.obtenerSucursales(req, res);
});

router.get("/vendedores/", (req, res) => {
  controller.obtenerVendedores(req, res);
});

router.get("/operaciones", (req, res) => {
  controller.listarOperacionesMovil(req, res);
});

router.get("/marcar_terminado/:id", (req, res) => {
  controller.marcarOperacionComoTerminada(req, res);
});

router.get("/marcar_cancelada/:id", (req, res) => {
  controller.marcarOperacionComoCancelada(req, res);
});

router.get("marcar_en_proceso/:id", (req, res) => {
  controller.cambiarEstadoOperacionMovil(req, res);
});

module.exports = router;
