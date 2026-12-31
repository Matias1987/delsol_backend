const express = require("express");
const router = express.Router();
const controller = require("../../controllers/FondoFijoController")

router.get("/:idsucursal", (req,res)=>{controller.obtenerFondoFijos(req, res)});
router.post("/", controller.crearFondoFijo);            
router.post("/gasto/", controller.crearGasto);            
router.post("/operaciones", controller.GetOperacionesFF);
router.get("/gastosff/:idsucursal", controller.getGastosFF)
router.get("/cerrar/:idsucursal", controller.cerrarCajaFF)
module.exports = router;