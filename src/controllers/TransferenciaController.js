const transferenciaService = require("../services/TransferenciaService");

const agregar_transferencia = (req, res) => {
  const { body } = req;
  transferenciaService.agregar_transferencia(body, (id) => {
    res.status(201).send({ status: "OK", data: id });
  });
};


const agregar_transferencia_desde_ccentral = (req, res) => {
  const { body } = req;
  transferenciaService.agregar_transferencia_desde_ccentral(body, (id) => {
    res.status(201).send({ status: "OK", data: id });
  });
};

const obtener_transferencias_enviadas = (req, res) => {
  const {
    params: { idcaja },
  } = req;

  transferenciaService.obtener_transferencias_enviadas(idcaja, (rows) => {
    res.status(201).send({ status: "OK", data: rows});
  });
};

const obtener_transferencias_recibidas = (req, res) => {
  const {
    params: { idcaja },
  } = req;

  transferenciaService.obtener_transferencias_recibidas(idcaja, (rows) => {
    res.status(201).send({ status: "OK", data: rows });
  });
};

module.exports = {
  agregar_transferencia,
  obtener_transferencias_enviadas,
  obtener_transferencias_recibidas,
  agregar_transferencia_desde_ccentral,
};
