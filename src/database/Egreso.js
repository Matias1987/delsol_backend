const mysql_connection = require("../lib/mysql_connection");
const {
  doQuery,
  doQueryV2,
  doTransaction,
} = require("./helpers/queriesHelper");

async function createEgresoV2(params, callback) {
  console.log("#########[crear egreso v2]#########");
  doTransaction(
    async (connection) => {
      const response = await doCreateEgreso(params, connection);
      console.log(response);
      return response;
    },
    (response) => {
      callback(null, { id: response.insertId });
    },
  );
}

async function doCreateEgreso(
  { idcaja, idMotivo, monto, comentarios, fk_deuda },
  connection,
) {
  console.log("crear egreso");
  console.log(params);
  const _fk_deuda = fk_deuda || null;
  const _comentarios = comentarios ?? null;
  const values = [idcaja, idMotivo, monto, _fk_deuda, _comentarios];
  const sql = `insert into 
  caja_master.cm_egreso (fk_caja, fk_motivo, monto, fk_deuda, comentarios) 
  values (?, ?, ?, ?, ?)`;

  return await connection.query(sql, values);
}

// Read
function getEgreso(params, callback) {
  const connection = mysql_connection.getConnection();
  if (!connection) {
    return callback(new Error("No database connection"));
  }

  const sql = "SELECT * FROM egresos WHERE id = ?";
  connection.connect();

  connection.query(sql, params, (err, results) => {
    if (err) {
      return callback(err);
    }
    // Assuming results.insertId contains the ID of the newly created record
    callback(null, { id: results.insertId, ...params });
  });
  connection.end();
}

// Update
function updateEgreso(params, callback) {
  const connection = mysql_connection.getConnection();
  if (!connection) {
    return callback(new Error("No database connection"));
  }

  const sql = "UPDATE egresos SET ? WHERE id = ?";
  connection.connect();

  connection.query(sql, params, (err, results) => {
    if (err) {
      return callback(err);
    }
    // Assuming results.insertId contains the ID of the newly created record
    callback(null, { id: results.insertId, ...params });
  });
  connection.end();
}

// Delete
function deleteEgreso(params, callback) {
  const connection = mysql_connection.getConnection();
  if (!connection) {
    return callback(new Error("No database connection"));
  }

  const sql = "DELETE FROM egresos WHERE id = ?";
  connection.connect();

  connection.query(sql, params, (err, results) => {
    if (err) {
      return callback(err);
    }
    // Assuming results.insertId contains the ID of the newly created record
    callback(null, { id: results.insertId, ...params });
  });
  connection.end();
}

function getEgresoList(callback) {
  const connection = mysql_connection.getConnection();
  if (!connection) {
    return callback(new Error("No database connection"));
  }

  const sql = "SELECT * FROM egresos";
  connection.connect();

  connection.query(sql, (err, results) => {
    if (err) {
      return callback(err);
    }
    callback(null, results);
  });
  connection.end();
}

const listar_v2 = async (
  { fechaDesde = null, fechaHasta = null, fk_motivo = null } = {},
  callback,
) => {
  const logic = async (connection) => {
    let sql = `
    SELECT
      e.idegreso,
      e.monto,
      e.fecha,
      e.activo,
      e.fk_motivo,
      cg.nombre as motivo
    FROM caja_master.cm_egreso e inner join concepto_gasto cg on cg.idconcepto_gasto = e.fk_motivo
    WHERE e.activo = 1
  `;

    const params = [];

    if (fechaDesde) {
      sql += ` AND e.fecha >= ?`;
      params.push(fechaDesde);
    }

    if (fechaHasta) {
      sql += ` AND e.fecha <= ?`;
      params.push(fechaHasta);
    }

    if (fk_motivo) {
      sql += ` AND e.fk_motivo = ?`;
      params.push(fk_motivo);
    }

    sql += ` ORDER BY e.fecha DESC`;

    //console.log(connection.format(sql))
    const [rows] = await connection.query(sql, params);
    console.log(rows);
    return rows;
  };
  doTransaction(logic, (response) => {
    callback(response);
  });
};

module.exports = {
  //createEgreso,
  getEgreso,
  updateEgreso,
  deleteEgreso,
  getEgresoList,
  createEgresoV2,
  listar_v2,
  doCreateEgreso,
};

/**
 * const createEgresosModo = (idEgreso, data, callback) => {
  const values = data
    .map(
      (modo) =>
        `(${idEgreso}, '${modo.modo}', ${modo.fk_cta_bancaria || null}, ${modo.monto})`,
    )
    .join(", ");
  const sql = `INSERT INTO caja_master.cm_egreso_modo (fk_egreso, modo, fk_cta_bancaria, monto) VALUES ${values}`;
  console.log(sql);
  doQuery(sql, (results) => {
    if (!results) {
      console.log("Failed to create egreso modos");
      return callback(null);
    }
    callback(results.data);
  });
};
 */

// Example CRUD methods for Egreso with 'params' and 'callback' arguments
// Create
/*
function createEgreso(params, callback) {
  const connection = mysql_connection.getConnection();
  if (!connection) {
    return callback(new Error("No database connection"));
  }

  const sql = `insert into caja_master.cm_egreso (fk_caja, fk_motivo, monto) values (${connection.escape(params.idcaja)}, ${connection.escape(params.idMotivo)}, ${connection.escape(params.monto)})`;
  //console.log(sql)
  connection.connect();

  connection.query(sql, (err, results) => {
    if (err) {
      return callback(err);
    }
    // Assuming results.insertId contains the ID of the newly created record
    callback(null, { id: results.insertId, ...params });
  });
  connection.end();
}*/
