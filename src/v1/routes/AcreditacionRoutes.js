// routes/acreditacion.routes.js

const express = require("express");
const router = express.Router();

const AcreditacionController = require("../../controllers/AcreditacionController");

router.post("/crear", AcreditacionController.crear);
router.get("/listar", AcreditacionController.listar);
router.get("/listar/mes", AcreditacionController.listar_mes);
//not yet
router.get("/:id", AcreditacionController.obtenerPorId);

module.exports = router;
