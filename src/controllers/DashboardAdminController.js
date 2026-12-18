const DashboardService = require("../services/DashboardAminService");

const obtenerResumenFinanciero = async (req, res) => {
  try {
    const { mes } = req.query;

    const resultado = await DashboardService.obtenerResumenFinanciero(mes);

    return res.status(200).json({
      success: true,
      data: resultado,
    });
  } catch (error) {
    console.error("Error al obtener resumen financiero:", error);

    const status = error.status || 500;

    return res.status(status).json({
      success: false,
      message:
        status === 400
          ? error.message
          : "Error al obtener el resumen financiero",
    });
  }
};

module.exports = { obtenerResumenFinanciero };
