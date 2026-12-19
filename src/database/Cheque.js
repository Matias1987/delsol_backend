/**
{
  "tipo_origen": "OBRA_SOCIAL",
  "fk_obra_social": 15,
  "fecha": "2026-12-19",
  "monto": 850000,
  "referencia": "Liquidación noviembre",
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
        "titular": "OSDE",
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
        "titular": "OSDE",
        "fecha_emision": "2026-12-19",
        "fecha_pago": "2027-01-30"
      }
    }
  ]
}
 */

const crear = async (data, connection = pool) => {
  const {
      fk_acreditacion_pago,
      numero_cheque,
      tipo_cheque,
      banco_emisor,
      titular,
      cuit_librador = null,
      fecha_emision,
      fecha_pago,
    } = data;

    const sql = `
      INSERT INTO cheque (
        fk_acreditacion_pago,
        numero_cheque,
        tipo_cheque,
        banco_emisor,
        titular,
        cuit_librador,
        fecha_emision,
        fecha_pago,
        estado
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RECIBIDO')
    `;

    const [result] = await connection.execute(sql, [
      fk_acreditacion_pago,
      numero_cheque,
      tipo_cheque,
      banco_emisor,
      titular,
      cuit_librador,
      fecha_emision,
      fecha_pago,
    ]);

    return result.insertId;
};

const obtenerPorId = async (idcheque, connection = pool) => {
  const [rows] = await connection.execute(
    `SELECT * FROM cheque WHERE idcheque = ? AND activo = 1`,
    [idcheque],
  );

  return rows[0] || null;
};

module.exports = {crear, obtenerPorId};
