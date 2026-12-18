const { doQueryV2 } = require("./helpers/queriesHelper");
const obtenerResumenFinanciero = async (fechaDesde, fechaHasta) => {
  const sql = `
      SELECT
        a.cantidad AS cantidad_acreditaciones,
        a.total AS total_acreditaciones,
        e.cantidad AS cantidad_gastos,
        e.total AS total_gastos,
        (a.total - e.total) AS balance
      FROM
        (
          SELECT
            COUNT(*) AS cantidad,
            COALESCE(SUM(monto), 0.000000) AS total
          FROM caja_master.acreditacion
          WHERE fecha >= ?
            AND fecha < ?
        ) a
      CROSS JOIN
        (
          SELECT
            COUNT(*) AS cantidad,
            COALESCE(SUM(monto), 0.000000) AS total
          FROM caja_master.cm_egreso
          WHERE fecha >= ?
            AND fecha < ?
        ) e
    `;

  const [rows] = await doQueryV2(sql, [
    fechaDesde,
    fechaHasta,
    fechaDesde,
    fechaHasta,
  ]);

  return rows[0];
};
module.exports = { obtenerResumenFinanciero };
