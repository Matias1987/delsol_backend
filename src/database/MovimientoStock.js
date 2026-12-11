const { doQueryV2 } = require("./helpers/queriesHelper");

const registrarMovimientosVenta = async (data, idventa, connection) => {
  console.log("#############[Registrar Movimientos de Stock para Venta]#############");
  const movimientos = generarMovimientosVenta(data, "venta", idventa);
  //console.log("Movimientos generados para la venta:", movimientos);
  return await registrarMovimientos(movimientos, connection);
};

const generarMovimientosVenta = (
  venta,
  referenciaTabla,
  referenciaId,
) => {
  const movimientosAgrupados = new Map();

  const agregarProducto = (producto) => {
    if (!producto?.idcodigo || !producto?.cantidad) {
      return;
    }

    const id = Number(producto.idcodigo);

    movimientosAgrupados.set(
      id,
      (movimientosAgrupados.get(id) || 0) +
        Number(producto.cantidad),
    );
  };

  if (Array.isArray(venta.productos)) {
    // Tipo 1
    venta.productos.forEach(agregarProducto);
  } else if (
    venta.productos &&
    typeof venta.productos === "object"
  ) {
    // Tipo 2
    Object.values(venta.productos)
      .forEach(agregarProducto);
  }

  return Array.from(
    movimientosAgrupados.entries(),
  ).map(([productoId, cantidad]) => ({
    productoId,
    sucursalId: venta.fksucursal,
    usuarioId: venta.fkusuario,
    tipo: "VENTA",
    cantidad: -cantidad,
    referenciaTabla,
    referenciaId,
    observaciones: null,
  }));
};

const registrarMovimientos = async (movimientos, conn) => {
  if (!movimientos.length) {
    return [];
  }

  const sucursalId = movimientos[0].sucursalId;

  const productoIds = movimientos.map((m) => m.productoId);

  // 1. Bloquear todos los registros de stock
  const [stocks] = await conn.query(
    `
      SELECT *
      FROM stock
      WHERE sucursal_idsucursal = ?
      AND codigo_idcodigo IN (${productoIds.map(() => "?").join(",")})
      FOR UPDATE
      `,
    [sucursalId, ...productoIds],
  );

  const stockMap = new Map();

  stocks.forEach((stock) => {
    stockMap.set(stock.codigo_idcodigo, stock);
  });

  const updates = [];
  const inserts = [];
  const resultados = [];

  for (const movimiento of movimientos) {
    const {
      productoId,
      usuarioId,
      tipo,
      cantidad,
      referenciaTabla,
      referenciaId,
      observaciones,
    } = movimiento;

    const stock = stockMap.get(productoId);

    if (!stock) {
      throw new Error(`Stock inexistente para producto ${productoId}`);
    }

    const stockActual = Number(stock.cantidad);
    const stockNuevo = stockActual + Number(cantidad);

    if (stockNuevo < 0) {
      throw new Error(`Stock insuficiente para producto ${productoId}`);
    }

    // importante para movimientos repetidos del mismo producto
    stock.cantidad = stockNuevo;

    updates.push({
      productoId,
      stockNuevo,
    });

    inserts.push([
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
    ]);

    resultados.push({
      productoId,
      stockAnterior: stockActual,
      stockNuevo,
    });
  }

  // 2. UPDATE masivo
  const updateSql = `
      UPDATE stock
      SET cantidad = CASE codigo_idcodigo
        ${updates
          .map((u) => `WHEN ${u.productoId} THEN ${u.stockNuevo}`)
          .join("\n")}
      END
      WHERE sucursal_idsucursal = ?
      AND codigo_idcodigo IN (${updates.map((u) => u.productoId).join(",")})
    `;

 

  await conn.query(updateSql, [sucursalId]);
  
  // 3. INSERT masivo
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
      VALUES ?
      `,
    [inserts.map((i) => [new Date(), ...i])],
  );

  return resultados;
};

const listar = async (filtros) => {
  const {
    sucursalId,
    productoId,
    usuarioId,
    tipo,
    fechaDesde,
    fechaHasta,
    referenciaId,
    referenciaTabla,
    page = 1,
    pageSize = 50,
  } = filtros;

  let where = `
    WHERE 1 = 1
  `;

  const params = [];

  if (sucursalId) {
    where += `
      AND ms.sucursal_idsucursal = ?
    `;
    params.push(sucursalId);
  }

  if (productoId) {
    where += `
      AND ms.codigo_idcodigo = ?
    `;
    params.push(productoId);
  }

  if (usuarioId) {
    where += `
      AND ms.usuario_idusuario = ?
    `;
    params.push(usuarioId);
  }

  if (tipo) {
    where += `
      AND ms.tipo = ?
    `;
    params.push(tipo);
  }

  if (referenciaId) {
    where += `
      AND ms.referencia_id = ?
    `;
    params.push(referenciaId);
  }

  if (referenciaTabla) {
    where += `
      AND ms.referencia_tabla = ?
    `;
    params.push(referenciaTabla);
  }

  if (fechaDesde) {
    where += `
      AND ms.fecha >= ?
    `;
    params.push(fechaDesde);
  }

  if (fechaHasta) {
    where += `
      AND ms.fecha <= ?
    `;
    params.push(
      fechaHasta + " 23:59:59",
    );
  }

  const offset =
    (Number(page) - 1) *
    Number(pageSize);

  const sqlCount = `
    SELECT COUNT(*) total
    FROM movimiento_stock ms
    ${where}
  `;

  const sqlData = `
    SELECT
      ms.*,
      c.descripcion AS producto,
      s.nombre AS sucursal,
      u.nombre AS usuario,
      c.codigo AS codigo_producto
    FROM movimiento_stock ms
    LEFT JOIN codigo c
      ON c.idcodigo = ms.codigo_idcodigo
    LEFT JOIN sucursal s
      ON s.idsucursal = ms.sucursal_idsucursal
    LEFT JOIN usuario u
      ON u.idusuario = ms.usuario_idusuario
    INNER JOIN codigo c2 on c2.idcodigo = ms.codigo_idcodigo 
    ${where}
    ORDER BY ms.fecha DESC
    LIMIT ?
    OFFSET ?
  `;

  console.log("SQL Count:", sqlCount);
  console.log("SQL Data:", sqlData);
  console.log("Params:", params);

  const [countRows] =
    await doQueryV2(sqlCount, params);

  const [rows] =
    await doQueryV2(
      sqlData,
      [
        ...params,
        Number(pageSize),
        offset,
      ],
    );

  return {
    total: countRows[0].total,
    page: Number(page),
    pageSize: Number(pageSize),
    rows,
  };
};

module.exports = {
  registrarMovimientosVenta,
  registrarMovimientos,
  listar
};

