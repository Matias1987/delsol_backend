const service = require("../services/MovimientoStockService");

const registrarMovimiento = async (req, res) => {
  try {
    const movimientoId = await service.registrarMovimiento(req.body);
    res.json({
      ok: true,
      movimientoId: movimientoId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      ok: false,
      message: error.message,
    });
  }
};

/**
 * response:
 * {
    "ok": true,
    "movimientos": [
        {
            "idmovimiento": 125,
            "fecha": "2026-11-30 09:15:33",
            "tipo": "VENTA",
            "cantidad": -2,
            "stock_anterior": 15,
            "stock_nuevo": 13,
            "producto": "Acuvue Oasys",
            "sucursal": "Centro",
            "usuario": "Juan Perez"
        }
    ]
} 
 */

const listarMovimientos = async (req, res) => {
  try {
    const movimientos = await service.listar(req.query);

    res.json({
      ok: true,
      movimientos,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      ok: false,
      message: error.message,
    });
  }
};

module.exports = {
  registrarMovimiento,
  listarMovimientos,
};