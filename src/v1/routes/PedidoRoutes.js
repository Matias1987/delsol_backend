const express = require("express");

const controller = require("../../controllers/PedidoController");

const router = express.Router();

router.get("/:idpedido", (req, res) => {
  controller.detalle_pedido(req, res);
});

router.get("/:idsucursal_origen/:tipo/:idsucursal_dest", (req, res) => {
  controller.lista_pedidos(req, res);
});

router.post("/", (req, res) => {
  controller.crearPedido(req, res);
});

router.post("/anular/", (req, res) => {
  controller.anular_pedido(req, res);
});

router.post("/update/", (req, res) => {
  controller.actualizar_pedido(req, res);
});

module.exports = router;
