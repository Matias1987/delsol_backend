const listar = async ({ sucursal, estado, desde, hasta, limit, offset }) => {
  const filtros = [];
  const params = [];

  if (sucursal != null) {
    filtros.push("sucursal_idsucursal = ?");
    params.push(sucursal);
  }

  if (estado) {
    filtros.push("estado = ?");
    params.push(estado);
  }

  if (desde) {
    filtros.push("fecha_inicio >= ?");
    params.push(desde);
  }

  if (hasta) {
    filtros.push("fecha_inicio <= ?");
    params.push(hasta);
  }

  const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";

  const [totalRows] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM inventario_control ${where}`,
    params,
  );

  const [rows] = await pool.query(
    `SELECT *
       FROM inventario_control
       ${where}
       ORDER BY fecha_inicio DESC, idcontrol DESC
       LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    total: totalRows[0].total,
    registros: rows,
  };
};

const obtener = async (id, db = pool) => {
  const [rows] = await db.query(
    `SELECT *
       FROM inventario_control
       WHERE idcontrol = ?`,
    [id],
  );

  return rows[0] || null;
};

const crear = async ({ sucursal, usuario, observaciones }) => {
  const [result] = await pool.query(
    `INSERT INTO inventario_control
       (
         sucursal_idsucursal,
         usuario_idusuario,
         fecha_inicio,
         estado,
         observaciones
       )
       VALUES (?, ?, NOW(), 'ABIERTO', ?)`,
    [sucursal, usuario, observaciones ?? null],
  );

  return result.insertId;
};

const actualizar = async (id, observaciones) => {
  const [result] = await pool.query(
    `UPDATE inventario_control
       SET observaciones = ?
       WHERE idcontrol = ?
         AND estado = 'ABIERTO'`,
    [observaciones, id],
  );

  return result.affectedRows;
};

const finalizar = async (id) => {
  const [result] = await pool.query(
    `UPDATE inventario_control
       SET estado = 'FINALIZADO',
           fecha_fin = NOW()
       WHERE idcontrol = ?
         AND estado = 'ABIERTO'`,
    [id],
  );

  return result.affectedRows;
};

const listarDetalles = async (id) => {
  const [rows] = await pool.query(
    `SELECT *
       FROM inventario_control_detalle
       WHERE control_idcontrol = ?
       ORDER BY iddetalle`,
    [id],
  );

  return rows;
};

const obtenerDetalle = async (id, iddetalle, db = pool) => {
  const [rows] = await db.query(
    `SELECT *
       FROM inventario_control_detalle
       WHERE control_idcontrol = ?
         AND iddetalle = ?`,
    [id, iddetalle],
  );

  return rows[0] || null;
};

const obtenerStock = async (sucursal, codigo, db = pool) => {
  const [rows] = await db.query(
    `SELECT cantidad
       FROM stock
       WHERE sucursal_idsucursal = ?
         AND codigo_idcodigo = ?`,
    [sucursal, codigo],
  );

  return rows[0] || null;
};

const crearDetalle = async (db, data) => {
  const [result] = await db.query(
    `INSERT INTO inventario_control_detalle
       (
         control_idcontrol,
         sucursal_idsucursal,
         codigo_idcodigo,
         stock_sistema,
         stock_fisico,
         diferencia,
         aplicar_ajuste,
         observaciones
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.control,
      data.sucursal,
      data.codigo,
      data.stock_sistema,
      data.stock_fisico,
      data.diferencia,
      data.aplicar_ajuste,
      data.observaciones,
    ],
  );

  return result.insertId;
};

const actualizarDetalle = async (db, id, iddetalle, data) => {
  const [result] = await db.query(
    `UPDATE inventario_control_detalle
       SET stock_fisico = ?,
           diferencia = ?,
           aplicar_ajuste = ?,
           observaciones = ?
       WHERE control_idcontrol = ?
         AND iddetalle = ?`,
    [
      data.stock_fisico,
      data.diferencia,
      data.aplicar_ajuste,
      data.observaciones,
      id,
      iddetalle,
    ],
  );

  return result.affectedRows;
};

const eliminarDetalle = async (db, id, iddetalle) => {
  const [result] = await db.query(
    `DELETE FROM inventario_control_detalle
       WHERE control_idcontrol = ?
         AND iddetalle = ?`,
    [id, iddetalle],
  );

  return result.affectedRows;
};
