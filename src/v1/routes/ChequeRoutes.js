const express = require("express");
const router = express.Router();

const ChequeController = require("../controllers/cheque.controller");

/**
 * endpoints que dijo la ia que haga...
 * POST	/api/cheques	Registrar cheque
GET	/api/cheques	Listar cheques
GET	/api/cheques/:id	Obtener detalle
PATCH	/api/cheques/:id/depositar	Registrar depósito
PATCH	/api/cheques/:id/acreditar	Confirmar acreditación
PATCH	/api/cheques/:id/rechazar	Registrar rechazo
 */

router.post("/", ChequeController.crear);

module.exports = router;