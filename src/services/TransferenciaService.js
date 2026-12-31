const TransferenciaDB = require("../database/TransferenciaCajaV2");

const agregar_transferencia = (data, callback) => {
  TransferenciaDB.generar_transferencia_v3(data, (result) => {
    callback(result);
  });
};

const agregar_transferencia_desde_ccentral = (data, callback) => {
  TransferenciaDB.generar_transferencia_v3(
    { ...data, desde_caja_central: true },
    (result) => {
      callback(result);
    },
  );
};

const obtener_transferencias_enviadas = (data, callback) => {
  TransferenciaDB.obtener_transferencias_enviadas(data, (result) => {
    callback(result);
  });
};
const obtener_transferencias_recibidas = (data, callback) => {
  TransferenciaDB.obtener_transferencias_recibidas(data, (result) => {
    callback(result);
  });
};

module.exports = {
  agregar_transferencia,
  obtener_transferencias_enviadas,
  obtener_transferencias_recibidas,
  agregar_transferencia_desde_ccentral,
};
