const db = require("../database");

const crear = async (data) => {
  const sql = `
        INSERT INTO
        inventario_control_detalle
        (
            control_idcontrol,
            codigo_idcodigo,
            stock_sistema,
            stock_fisico,
            diferencia,
            aplicar_ajuste,
            observaciones
        )
        VALUES (
            ?, ?, ?, ?, ?, ?, ?
        )
    `;

  const [result] = await db.execute(sql, [
    data.control_idcontrol,
    data.codigo_idcodigo,
    data.stock_sistema,
    data.stock_fisico,
    data.diferencia,
    data.aplicar_ajuste,
    data.observaciones,
  ]);

  return result.insertId;
};

const crearLote = async (controlId, detalles) => {
  if (!detalles.length) {
    return {
      affectedRows: 0,
    };
  }

  const valores = [];

  detalles.forEach((item) => {
    valores.push([
      controlId,
      item.codigo_idcodigo,
      item.stock_sistema,
      item.stock_fisico,
      item.diferencia,
      item.aplicar_ajuste || 0,
      item.observaciones || null,
    ]);
  });

  const sql = `
        INSERT INTO
        inventario_control_detalle
        (
            control_idcontrol,
            codigo_idcodigo,
            stock_sistema,
            stock_fisico,
            diferencia,
            aplicar_ajuste,
            observaciones
        )
        VALUES ?
        ON DUPLICATE KEY UPDATE

            stock_sistema =
            VALUES(stock_sistema),

            stock_fisico =
            VALUES(stock_fisico),

            diferencia =
            VALUES(diferencia),

            aplicar_ajuste =
            VALUES(aplicar_ajuste),

            observaciones =
            VALUES(observaciones)
    `;

  const [result] = await db.query(sql, [valores]);

  return result;
};

const listarPorControl = async (controlId) => {
  const sql = `
        SELECT

            icd.*,

            c.descripcion

        FROM
            inventario_control_detalle icd

        INNER JOIN codigo c
            ON c.idcodigo =
               icd.codigo_idcodigo

        WHERE
            icd.control_idcontrol = ?

        ORDER BY
            c.descripcion
    `;

  const [rows] = await db.execute(sql, [controlId]);

  return rows;
};

const actualizar = async (idDetalle, data) => {
  const sql = `
        UPDATE
            inventario_control_detalle
        SET
            stock_fisico = ?,
            diferencia = ?,
            aplicar_ajuste = ?,
            observaciones = ?
        WHERE
            iddetalle = ?
    `;

  const [result] = await db.execute(sql, [
    data.stock_fisico,
    data.diferencia,
    data.aplicar_ajuste,
    data.observaciones,
    idDetalle,
  ]);

  return result;
};

const eliminar = async (idDetalle) => {
  const [result] = await db.execute(
    `
            DELETE
            FROM inventario_control_detalle
            WHERE iddetalle = ?
            `,
    [idDetalle],
  );

  return result;
};

const obtenerDiferencias = async (controlId) => {
  const sql = `
        SELECT *

        FROM inventario_control_detalle

        WHERE
            control_idcontrol = ?

        AND
            aplicar_ajuste = 1

        AND
            diferencia <> 0
    `;

  const [rows] = await db.execute(sql, [controlId]);

  return rows;
};

module.exports = {
  crear,
  crearLote,
  listarPorControl,
  actualizar,
  eliminar,
  obtenerDiferencias,
};
