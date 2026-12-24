const { doTransaction } = require("./helpers/queriesHelper");

const convertirFechaMySQL = (fecha) => {
  if (typeof fecha !== "string" || !fecha.trim()) {
    throw new Error("Fecha inválida");
  }

  // Excepción: fecha sin hora (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return `${fecha} 00:00:00`;
  }

  // Comportamiento original
  const date = new Date(fecha);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Formato de fecha inválido");
  }

  return date.toISOString().slice(0, 19).replace("T", " ");
};

const crear = async (connection, data) => {
  console.log(data)
  const mysqlDate = convertirFechaMySQL(data.fecha);

  const [result] = await connection.query(
    `
      INSERT INTO caja_master.acreditacion
      (
        fecha,
        monto,
        tipo_origen,
        fk_tarjeta,
        fk_obra_social,
        fk_cuenta_bancaria,
        referencia,
        observaciones,
        fk_caja
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
    [
      mysqlDate,
      data.monto,
      data.tipo_origen,
      data.fk_tarjeta,
      data.fk_obra_social,
      data.fk_cuenta_bancaria,
      data.referencia,
      data.observaciones,
      data.idcaja,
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

const listar = async (
  { page = 1, pageSize = 50, fechaDesde, fechaHasta, tipoOrigen },
  callback,
) => {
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

    console.log({
      fechaDesde,
      fechaHasta,
    });

    const offset = (page - 1) * pageSize;
    console.log("###########");
    /*console.log(connection.format(`
      SELECT
        a.idacreditacion,
        a.fecha,
        a.monto,
        a.tipo_origen,
        a.referencia,
        a.fk_tarjeta,
        t.nombre AS tarjeta,
        m.nombre AS obra_social,
        cb.alias AS cuenta_bancaria
      FROM caja_master.acreditacion a
      LEFT JOIN tarjeta t
        ON t.idtarjeta = a.fk_tarjeta
      LEFT JOIN mutual m
        ON m.idmutual = a.fk_obra_social
      INNER JOIN banco_cuenta_bancaria cb
        ON cb.id_cuenta_bancaria = a.fk_cuenta_bancaria
      ${whereClause}
      ORDER BY a.fecha DESC
      LIMIT ?
      OFFSET ?
      `,
      [...params, Number(pageSize), Number(offset)]))*/

    const [rows] = await connection.query(
      `
      SELECT
        a.idacreditacion,
        a.fecha,
        a.monto,
        a.tipo_origen,
        a.referencia,
        a.fk_tarjeta,
        t.nombre AS nombre_tarjeta,
        m.nombre AS obra_social,
        cb.alias AS cuenta_nombre
      FROM caja_master.acreditacion a
      LEFT JOIN tarjeta t
        ON t.idtarjeta = a.fk_tarjeta
      LEFT JOIN mutual m
        ON m.idmutual = a.fk_obra_social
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
      FROM caja_master.acreditacion a
      ${whereClause}
      `,
      params,
    );

    return {
      data: rows,
      total: totalRows[0].total,
    };
  };

  return await doTransaction(logic, (resp) => {
    console.log(JSON.stringify(resp));
    callback(resp.data);
  });
};

const update_fkingreso = async (idtransaccion, idingreso, connection) => {
  const q = `update caja_master.acreditacion a set a.fk_ingreso=? where a.idacreditacion=?`;
  return await connection.query(q, [idingreso, idtransaccion]);
};

/*
{
  "tipo_origen": "OBRA_SOCIAL",
  "fk_obra_social": 15,
  "fecha": "2026-12-19",
  "monto": 850000,
  "referencia": "Liquidación noviembre",
  "observaciones": "",
  "pagos": [
    {
      "medio_pago": "TRANSFERENCIA",
      "monto": 350000,
      "fk_cuenta_bancaria": 2
    },
    {
      "medio_pago": "CHEQUE",
      "monto": 200000,
      "cheque": {
        "numero_cheque": "001234",
        "tipo_cheque": "DIFERIDO",
        "banco_emisor": "Galicia",
        "titular": "Obra Social Ejemplo",
        "cuit_librador": "30-12345678-9",
        "fecha_emision": "2026-12-19",
        "fecha_pago": "2027-01-15"
      }
    },
    {
      "medio_pago": "CHEQUE",
      "monto": 300000,
      "cheque": {
        "numero_cheque": "001235",
        "tipo_cheque": "DIFERIDO",
        "banco_emisor": "Galicia",
        "titular": "Obra Social Ejemplo",
        "fecha_emision": "2026-12-19",
        "fecha_pago": "2027-01-30"
      }
    }
  ]
}
*/
const crear_v2 = async (connection, data) => {
  /**
    * class AcreditacionModel {
  static async crear(data, connection) {
    const {
      tipo_origen,
      fk_tarjeta = null,
      fk_obra_social = null,
      fecha,
      monto,
      referencia = null,
      observaciones = null,
    } = data;

    const sql = `
      INSERT INTO acreditacion (
        tipo_origen,
        fk_tarjeta,
        fk_obra_social,
        fecha,
        monto,
        referencia,
        observaciones
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await connection.execute(sql, [
      tipo_origen,
      fk_tarjeta,
      fk_obra_social,
      fecha,
      monto,
      referencia,
      observaciones,
    ]);

    return result.insertId;
  }
}

module.exports = AcreditacionModel;
    */
};
/*
const importar = async (movimientos) => {
    const connection = await pool.getConnection();

    let transaccionIniciada = false;

    try {
      await connection.beginTransaction();
      transaccionIniciada = true;

      const ids = [];

      const sql = `
        INSERT INTO acreditacion (
          fecha,
          monto
        )
        VALUES (
          ?,
          CAST(? AS DECIMAL(20,6))
        )
      `;

      for (const movimiento of movimientos) {
        const [resultado] = await connection.execute(
          sql,
          [
            movimiento.fecha,
            movimiento.monto,
          ]
        );

        ids.push(resultado.insertId);
      }

      await connection.commit();
      transaccionIniciada = false;

      return {
        cantidad: ids.length,
        ids,
      };

    } catch (error) {
      if (transaccionIniciada) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(
            "Error al revertir importación:",
            rollbackError
          );
        }
      }

      throw error;

    } finally {
      connection.release();
    }
  }*/

module.exports = { crear, listar, obtenerPorId, update_fkingreso };
