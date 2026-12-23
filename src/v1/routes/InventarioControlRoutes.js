const express = require("express");
const router = express.Router();

const controller = require(
  "../controllers/inventarioControl.controller"
);

// Controles
router.get("/", controller.listar);
router.get("/:id", controller.obtener);
router.post("/", controller.crear);
router.put("/:id", controller.actualizar);
router.patch("/:id/finalizar", controller.finalizar);

// Detalles
router.get("/:id/detalles", controller.listarDetalles);
router.post("/:id/detalles", controller.crearDetalle);

router.put(
  "/:id/detalles/:iddetalle",
  controller.actualizarDetalle
);

router.delete(
  "/:id/detalles/:iddetalle",
  controller.eliminarDetalle
);


module.exports = router;