export const registrarMovimiento = async ({
  productoId,
  sucursalId,
  usuarioId,
  tipo,
  cantidad,
  referenciaTabla,
  referenciaId,
  observaciones,
}) => {
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `
            SELECT *
            FROM stock
            WHERE sucursal_idsucursal = ?
            AND codigo_idcodigo = ?
            FOR UPDATE
            `,
      [sucursalId, productoId],
    );

    if (!rows.length) {
      throw new Error("Stock inexistente");
    }

    const stockActual = Number(rows[0].cantidad);

    const stockNuevo = stockActual + Number(cantidad);

    if (stockNuevo < 0) {
      throw new Error("Stock insuficiente");
    }

    await conn.query(
      `
            UPDATE stock
            SET cantidad = ?
            WHERE sucursal_idsucursal = ?
            AND codigo_idcodigo = ?
            `,
      [stockNuevo, sucursalId, productoId],
    );

    await conn.query(
      `
            INSERT INTO movimiento_stock (
                fecha,
                codigo_idcodigo,
                sucursal_idsucursal,
                usuario_idusuario,
                tipo,
                cantidad,
                stock_anterior,
                stock_nuevo,
                referencia_tabla,
                referencia_id,
                observaciones
            )
            VALUES (
                NOW(),
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            `,
      [
        productoId,
        sucursalId,
        usuarioId,
        tipo,
        cantidad,
        stockActual,
        stockNuevo,
        referenciaTabla,
        referenciaId,
        observaciones,
      ],
    );

    await conn.commit();

    return {
      stockAnterior: stockActual,
      stockNuevo,
    };
  } catch (err) {
    await conn.rollback();

    throw err;
  } finally {
    conn.release();
  }
};

export const listar = async (filtros) => {
  const {
    sucursalId,
    productoId,
    usuarioId,
    tipo,
    fechaDesde,
    fechaHasta,
    referenciaId,
    referenciaTabla,
  } = filtros;

  let sql = `
        SELECT

            ms.*,

            c.descripcion AS producto,

            s.nombre AS sucursal,

            u.nombre AS usuario

        FROM movimiento_stock ms

        LEFT JOIN codigo c
            ON c.idcodigo = ms.codigo_idcodigo

        LEFT JOIN sucursal s
            ON s.idsucursal = ms.sucursal_idsucursal

        LEFT JOIN usuario u
            ON u.idusuario = ms.usuario_idusuario

        WHERE 1 = 1
    `;

  const params = [];

  if (sucursalId) {
    sql += `
            AND ms.sucursal_idsucursal = ?
        `;
    params.push(sucursalId);
  }

  if (productoId) {
    sql += `
            AND ms.codigo_idcodigo = ?
        `;
    params.push(productoId);
  }

  if (usuarioId) {
    sql += `
            AND ms.usuario_idusuario = ?
        `;
    params.push(usuarioId);
  }

  if (tipo) {
    sql += `
            AND ms.tipo = ?
        `;
    params.push(tipo);
  }

  if (referenciaId) {
    sql += `
            AND ms.referencia_id = ?
        `;
    params.push(referenciaId);
  }

  if (referenciaTabla) {
    sql += `
            AND ms.referencia_tabla = ?
        `;
    params.push(referenciaTabla);
  }

  if (fechaDesde) {
    sql += `
            AND ms.fecha >= ?
        `;
    params.push(fechaDesde);
  }

  if (fechaHasta) {
    sql += `
            AND ms.fecha <= ?
        `;
    params.push(fechaHasta + " 23:59:59");
  }

  sql += `
        ORDER BY ms.fecha DESC
        LIMIT 500
    `;

  const [rows] = await db.query(sql, params);

  return rows;
};
