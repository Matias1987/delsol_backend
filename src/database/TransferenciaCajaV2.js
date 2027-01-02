const mysql_connection = require("../lib/mysql_connection");
const dbEgreso = require("../database/Egreso");
const dbIngreso = require("../database/Ingreso");
const dbCajaM = require("./CajaMaster");
const dbCaja = require("./Caja");
const { doTransaction, doQueryV2 } = require("./helpers/queriesHelper");

const doQuery = (query, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, rows, fields) => {
    callback(rows);
  });
  connection.end();
};
/**
 * first generate the egreso and ingreso, then generate the transferencia
 *
 * @param {Object} data - The data for the transferencia
 */
const generarTransferenciaCaja = (data, callback) => {
  //return callback({}); //only for testing
  dbEgreso.createEgresoV2(
    {
      idcaja: data.idCajaOrigen,
      monto: data.monto,
      idMotivo: null,
    },
    (err, egreso) => {
      if (err) return callback(err);

      dbIngreso.createIngreso(
        {
          idcaja: data.idCajaDestino,
          monto: data.monto_real ? data.monto_real : data.monto,
          fuente: data.comentarios,
        },
        (err, ingreso) => {
          if (err) return callback(err);

          generar_transferencia(
            {
              c_egreso_idegreso: egreso.id,
              c_ingreso_idingreso: ingreso.id,
              id_caja_origen: data.idCajaOrigen,
              id_caja_destino: data.idCajaDestino,
              monto: data.monto,
              monto_real: data.monto_real,
              //observaciones: data.observaciones,
              comentarios: data.comentarios,
            },
            (err, result) => {
              if (err) return callback(err);
              callback(null, result);
            },
          );
        },
      );
    },
  );
};

const generar_transferencia = (data, callback) => {
  const query = `
    insert into caja_master.cm_transferencia_caja
    (
      c_egreso_idegreso,
      c_ingreso_idingreso,
      monto, 
      id_caja_origen, 
      id_caja_destino,
      fecha,
      comentarios,
      monto_real
    )
    values
  (
    ${data.c_egreso_idegreso},
    ${data.c_ingreso_idingreso},
    ${data.monto},
    ${data.id_caja_origen},
    ${data.id_caja_destino},
    date(now()),
    '${data.comentarios}',
    ${data.monto_real}
  )
  `;
  doQuery(query, (result) => {
    callback(result);
  });
};
/*
const obtener_transferencias_enviadas = (data, callback) => {
  const query = `SELECT tc.*, c1.nombre AS caja_origen, c2.nombre AS caja_destino 
               FROM transferencia_caja tc 
               JOIN caja c1 ON tc.id_caja_origen = c1.idcaja 
               JOIN caja c2 ON tc.id_caja_destino = c2.idcaja 
               WHERE tc.id_caja_origen = ?`;
  doQuery(query, [data.id_caja_origen], (result) => {
    callback(result);
  });
};
const obtener_transferencias_recibidas = (data, callback) => {
  const query = `SELECT tc.*, c1.nombre AS caja_origen, c2.nombre AS caja_destino 
               FROM transferencia_caja tc 
               JOIN caja c1 ON tc.id_caja_origen = c1.idcaja 
               JOIN caja c2 ON tc.id_caja_destino = c2.idcaja 
               WHERE tc.id_caja_destino = ?`;
  doQuery(query, [data.id_caja_destino], (result) => {
    callback(result);
  });
};
*/

const obtener_transferencias_enviadas = async (idcaja, callback) => {
  const query = `SELECT tc.*
               FROM caja_master.cm_transferencia_caja tc 
               WHERE tc.id_caja_origen = ?`;
  const [resp] = await doQueryV2(query, [idcaja]);

  callback(resp);
};
const obtener_transferencias_recibidas = async (idcaja, callback) => {
  const query = `SELECT tc.*
               FROM caja_master.cm_transferencia_caja tc 
               WHERE tc.id_caja_destino = ?`;
  const resp = await doQueryV2(query, [idcaja]);
  callback(resp[0]);
};

const generar_transferencia_v3 = (
  data,
  callback,
) => {

  const __logic = async (connection) => {
    do_transferencia_caja(data, connection)
  };

  doTransaction(__logic, (response) => {
    callback(response);
  });
};

const do_transferencia_caja = async ({
  monto,
  idCajaDestino,
  idCajaOrigen,
  comentarios,
  desde_caja_central = false
}, connection) => {

  let _idCajaOrigen = idCajaOrigen;

  const q = `insert into caja_master.cm_transferencia_caja
    (
      c_egreso_idegreso,
      c_ingreso_idingreso,
      monto, 
      id_caja_origen, 
      id_caja_destino,
      fecha,
      comentarios,
      monto_real
    )
    values
  (
    ?,    ?,    ?,    ?,    ?,    date(now()),    ?,    ?
  )`;

  if (desde_caja_central) {
    //get caja central
    const cc = await dbCajaM.getCajaMasterV2(connection);

    _idCajaOrigen = cc[0][0].idcaja;
  }

  //crear ingreso:
  const respIngresoId = await dbIngreso.crearIngresoV2(connection, {
    idcaja: idCajaDestino,
    fuente: "transferencia",
    monto: monto,
  });
  //update saldo caja destino
  await dbCaja.modificar_caja_saldo(
    { idcaja: idCajaDestino, monto: monto },
    connection,
  );
  //update saldo caja origen
  await dbCaja.modificar_caja_saldo(
    { idcaja: _idCajaOrigen, monto: -monto },
    connection,
  );
  //crear egreso
  const respEgreso = await dbEgreso.doCreateEgreso(
    { idcaja: _idCajaOrigen, monto: monto, comentarios: comentarios, idMotivo: null },
    connection,
  );

  const res = await connection.query(q, [
    respEgreso[0].insertId,
    respIngresoId,
    monto,
    _idCajaOrigen,
    idCajaDestino,
    comentarios,
    monto,
  ]);

  return res.insertId;
}

module.exports = {
  do_transferencia_caja,
  generarTransferenciaCaja,
  obtener_transferencias_enviadas,
  obtener_transferencias_recibidas,
  generar_transferencia_v3,
};
