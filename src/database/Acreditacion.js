// models/acreditacion.model.js

const { doTransaction } = require("./helpers/queriesHelper");

const crear = async (connection, data) => {
  const [result] = await connection.query(
    `
      INSERT INTO acreditacion
      (
        fecha,
        monto,
        tipo_origen,
        fk_tarjeta,
        fk_obra_social,
        fk_cuenta_bancaria,
        referencia,
        observaciones
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
    [
      data.fecha,
      data.monto,
      data.tipo_origen,
      data.fk_tarjeta,
      data.fk_obra_social,
      data.fk_cuenta_bancaria,
      data.referencia,
      data.observaciones,
    ],
  );

  return result.insertId;
};

const obtenerPorId = async (id) => {
  const [rows] = await db.query(
    `
      SELECT
        a.*,
        t.nombre AS tarjeta,
        os.nombre AS obra_social,
        cb.alias AS cuenta_bancaria
      FROM acreditacion a
      LEFT JOIN tarjeta t
        ON t.idtarjeta = a.fk_tarjeta
      LEFT JOIN obra_social os
        ON os.idos = a.fk_obra_social
      INNER JOIN banco_cuenta_bancaria cb
        ON cb.id_cuenta_bancaria = a.fk_cuenta_bancaria
      WHERE a.idacreditacion = ?
      `,
    [id],
  );

  return rows[0];
};

const listar = async ({
  page = 1,
  pageSize = 50,
  fechaDesde,
  fechaHasta,
  tipoOrigen,
}) => {
  const logic = async (connection) => {
    const where = [];
    const params = [];

    if (fechaDesde) {
      where.push("DATE(a.fecha) >= ?");
      params.push(fechaDesde);
    }

    if (fechaHasta) {
      where.push("DATE(a.fecha) <= ?");
      params.push(fechaHasta);
    }

    if (tipoOrigen) {
      where.push("a.tipo_origen = ?");
      params.push(tipoOrigen);
    }

    const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const offset = (page - 1) * pageSize;

    const [rows] = await connection.query(
      `
      SELECT
        a.idacreditacion,
        a.fecha,
        a.monto,
        a.tipo_origen,
        a.referencia,
        t.nombre AS tarjeta,
        os.nombre AS obra_social,
        cb.alias AS cuenta_bancaria
      FROM acreditacion a
      LEFT JOIN tarjeta t
        ON t.idtarjeta = a.fk_tarjeta
      LEFT JOIN obra_social os
        ON os.idos = a.fk_obra_social
      INNER JOIN banco_cuenta_bancaria cb
        ON cb.id_cuenta_bancaria = a.fk_cuenta_bancaria
      ${whereClause}
      ORDER BY a.fecha DESC
      LIMIT ?
      OFFSET ?
      `,
      [...params, Number(pageSize), Number(offset)],
    );

    const [totalRows] = await connection.query(
      `
      SELECT COUNT(*) AS total
      FROM acreditacion a
      ${whereClause}
      `,
      params,
    );

    return {
      data: rows,
      total: totalRows[0].total,
    };
  };

  doTransaction(logic, (resp) => {
    return resp;
  });
};

const update_fkingreso = async (idtransaccion, idingreso) => {
  //to do
};
module.exports = { crear, listar, obtenerPorId, update_fkingreso };
