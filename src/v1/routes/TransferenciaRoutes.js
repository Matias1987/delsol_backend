const express = require("express");
const router = express.Router();
const transferencia = require("../../controllers/TransferenciaController")

router.post("/",(req,res)=>{
    transferencia.agregar_transferencia(req,res)
})

router.post("/desde_cc/",(req,res)=>{
    transferencia.agregar_transferencia_desde_ccentral(req,res)
})

router.get("/enviadas/:idcaja",(req,res)=>{
    transferencia.obtener_transferencias_enviadas(req,res)
})


router.get("/recibidas/:idcaja",(req,res)=>{
    transferencia.obtener_transferencias_recibidas(req,res)
})


module.exports = router;