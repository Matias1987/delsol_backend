const crear = async (data, connection) => {
  const {
    fk_acreditacion,
    medio_pago,
    monto,
    fk_cuenta_bancaria = null,
  } = data;

  const sql = `
      INSERT INTO acreditacion_pago (
        fk_acreditacion,
        medio_pago,
        monto,
        fk_cuenta_bancaria
      )
      VALUES (?, ?, ?, ?)
    `;

  const [result] = await connection.execute(sql, [
    fk_acreditacion,
    medio_pago,
    monto,
    fk_cuenta_bancaria,
  ]);

  return result.insertId;
};

module.exports = { crear };
