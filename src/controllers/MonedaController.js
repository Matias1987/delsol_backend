const service = require("../services/MonedaService");

const listar = async (req, res) => {
  const response = await service.listar();

  res.json({ data: response });
};

module.exports = {listar};
