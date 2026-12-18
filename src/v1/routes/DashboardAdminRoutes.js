const express = require("express");

const router = express.Router();

const DashboardController = require("../../controllers/DashboardAdminController");

router.get("/financiero", DashboardController.obtenerResumenFinanciero);

module.exports = router;
