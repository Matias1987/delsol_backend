const mysql_connection = require("../lib/mysql_connection");
const { doTransaction, doQueryV2 } = require("./helpers/queriesHelper");
const gastoDb = require("./Gasto");
const cajaDb = require("./Caja");
const cajaMDb = require("./CajaMaster");
const transferenciaDb = require("./TransferenciaCajaV2");
// Create FondoFijo
function create(params, callback) {
  const { idsucursal, saldo, saldoMinimo } = params;

  const _logic = async (connection) => {
    //ver si ya existe
    const [result] = await connection.query(
      "select * from caja c where c.sucursal_idsucursal= ? and c.nro=2 and c.estado='ABIERTA'",
      [idsucursal],
    );

    if (result.length > 0) {
      return { error: 1, msg: "caja existente" };
    }

    const response = await connection.query(
      "insert into caja (sucursal_idsucursal, monto_inicial, estado, nro, saldo, saldo_minimo) values (?,?,?,?,?,?)",
      [idsucursal, 0, "ABIERTA", 2, saldo, saldoMinimo],
    );

    return response[0].insertId;
  };

  doTransaction(_logic, (response) => callback(response));
}

// Get all FondoFijo
async function getAll(idsucursal) {
  let sql = `SELECT s.nombre, c.idcaja, s.idsucursal, c.saldo, c.saldo_minimo, c.estado FROM caja c inner join sucursal s on s.idsucursal = c.sucursal_idsucursal where c.nro=2 and c.estado='ABIERTA'`;
  if (idsucursal) {
    sql += ` and s.idsucursal=${idsucursal}`;
  }

  const [result] = await doQueryV2(sql, []);

  return result;
}

// Get FondoFijo by ID
async function GetOperacionesFF(data, callback) {
  const sql = `SELECT g.*
FROM gasto g
INNER JOIN caja c ON c.idcaja = g.caja_idcaja
WHERE g.sucursal_idsucursal = 16
  AND c.nro = 2;
`;

  const [response] = await doQueryV2(sql, []);

  return response;
}

async function getForSucursal(idsucursal, connection) {
  const sql = `SELECT * FROM caja c WHERE c.sucursal_idsucursal=?  AND c.nro=2 AND c.estado='ABIERTA' order by c.idcaja desc limit 1;`;

  const [response] = await connection.query(sql, [idsucursal]);

  return response;
}

function getBalance(idsucursal, callback) {
  const sql = `SELECT op.* from (
                    SELECT e.idegreso AS 'id', 'egreso' AS 'tipo', e.fecha, e.monto FROM c_egreso e WHERE e.fk_caja=0 
                    UNION 
                    SELECT i.idingreso AS 'id', 'ingreso' AS 'tipo', i.fecha, i.monto FROM c_ingreso i WHERE i.fk_caja=0
                    ) op ORDER BY op.id ;`;
  doQuery(sql, (err, results) => {
    if (err) return callback(err);
    callback(results);
  });
}

async function crearGasto(data, callback) {
  const { sucursal_idsucursal, monto } = data;

  const _logic = async (connection) => {
    //get caja

    const response = await getForSucursal(sucursal_idsucursal, connection);

    if (response.length < 1) {
      console.log("caja no encontrada");
      return { err: 1, msg: "caja no encontrada" };
    }

    const idcaja = response[0].idcaja;

    const response_gasto = await gastoDb.do_agregar_gasto_v2(
      { ...data, idcaja },
      connection,
    );

    //actualizar saldo caja
    await cajaDb.modificar_caja_saldo({ idcaja, monto: -monto }, connection);

    return response_gasto.insertId;
  };

  doTransaction(_logic, (response) => {
    callback(response);
  });
}

function getGastosFF(idsucursal, callback) {
  const _logic = async (connection) => {
    const resp = await getForSucursal(idsucursal, connection);

    if (resp.length < 1) {
      return [];
    }
    const idcaja = resp[0].idcaja;

    //get gastos
    const gastos = await gastoDb.obtener_gastos_caja_v2(idcaja, connection);

    return gastos[0];
  };

  doTransaction(_logic, (response) => {
    callback(response);
  });
}

const cerrarFF = async (idsucursal, callback) => {
  console.log("/*****[CIERRE DE FF]******/")
  console.log(idsucursal)
  const _logic = async (connection) => {
    //get current caja
    const resp = await getForSucursal(idsucursal, connection);

    if (resp.length < 1) {
      console.log("caja no encontrada");
      return { err: 1, msg: "caja no encontrada" };
    }

    const caja = resp[0];
    console.log("obtencion de caja")
    if (+caja.saldo > 0) {
      //get caja master
      const cc = await cajaMDb.getCajaMasterV2(connection);
      console.log(cc)
      const id_caja_master = cc[0][0].idcaja;
      //generar transferencia de caja ff a caja central
      console.log("creacion de transferencia de saldo: ");
      console.log(JSON.stringify({
        monto: caja.saldo,
        idCajaDestino: id_caja_master,
        idCajaOrigen: caja.idcaja,
        comentarios: "Saldo al cierre fondo fijo.",
      }))
      await transferenciaDb.do_transferencia_caja(
        {
          monto: caja.saldo,
          idCajaDestino: id_caja_master,
          idCajaOrigen: caja.idcaja,
          comentarios: "Saldo al cierre fondo fijo.",
        },
        connection,
      );

      //await cajaDb.modificar_caja_saldo({ idcaja: caja.idcaja, monto: -caja.saldo }, connection);
    }
    console.log("cierre de caja")
    await cajaDb.doCerrarCaja(caja.idcaja, connection);

    return { ok: 1, msg: "caja cerrada" };
  };

  doTransaction(_logic, (response) => {
    callback(response.data);
  });
};

module.exports = {
  create,
  getAll,
  GetOperacionesFF,
  getForSucursal,
  getBalance,
  crearGasto,
  getGastosFF,
  cerrarFF,
};
