const service = require("../services/AcreditacionService");

const crear = async (req, res) => {
  try {
    const result = await service.crear(req.body);

    return res.status(201).json({
      ok: true,
      ...result,
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      message: error.message,
    });
  }
};
const listar = async (req, res) => {
  try {
    await service.listar(req.query, (result) => {
      console.log("result::::");
      console.log(JSON.stringify(result));
      return res.status(201).json({
        ok: true,
        ...result,
      });
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      message: error.message,
    });
  }
};
const listar_mes = async (req, res) => {
  try {
    await service.listar_mes(req.query, (result) => {
      console.log("result::::");
      console.log(JSON.stringify(result));
      return res.status(201).json({
        ok: true,
        ...result,
      });
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      message: error.message,
    });
  }
};

const obtenerPorId = async (req, res) => {};

module.exports = { crear, listar, obtenerPorId, listar_mes };
