const enteroPositivo = (value) =>
  Number.isSafeInteger(Number(value)) && Number(value) > 0;

const cantidadValida = (value) =>
  value !== null &&
  value !== undefined &&
  value !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0 &&
  Number(value) <= 99999999.99 &&
  Math.round(Number(value) * 100) / 100 === Number(value);

const booleanoValido = (value) =>
  value === true || value === false || value === 1 || value === 0;

const listar = async (filtros = {}) => {
  const limit = Math.min(Math.max(Number(filtros.limit) || 20, 1), 100);

  const pagina = Math.max(Number(filtros.pagina) || 1, 1);
  const offset = (pagina - 1) * limit;

  return Model.listar({
    sucursal: filtros.sucursal,
    estado: filtros.estado,
    desde: filtros.desde,
    hasta: filtros.hasta,
    limit,
    offset,
  });
};

const obtener = async (id) => {
  if (!enteroPositivo(id)) {
    throw new HttpError(400, "ID de control inválido");
  }

  const control = await Model.obtener(id);

  if (!control) {
    throw new HttpError(404, "Control no encontrado");
  }

  return control;
};

const crear = async (data) => {
  if (
    !enteroPositivo(data.sucursal_idsucursal) ||
    !enteroPositivo(data.usuario_idusuario)
  ) {
    throw new HttpError(400, "Sucursal o usuario inválido");
  }

  const id = await Model.crear({
    sucursal: data.sucursal_idsucursal,
    usuario: data.usuario_idusuario,
    observaciones: data.observaciones,
  });

  return this.obtener(id);
};

const actualizar = async (id, data) => {
  await this.obtener(id);

  if (data.observaciones !== null && typeof data.observaciones !== "string") {
    throw new HttpError(400, "Observaciones inválidas");
  }

  const afectados = await Model.actualizar(id, data.observaciones ?? null);

  if (!afectados) {
    throw new HttpError(409, "El control no está abierto");
  }

  return this.obtener(id);
};

const finalizar = async (id) => {
  await this.obtener(id);

  const afectados = await Model.finalizar(id);

  if (!afectados) {
    throw new HttpError(409, "El control ya no está abierto");
  }

  return this.obtener(id);
};

const listarDetalles = async (id) => {
  await this.obtener(id);
  return Model.listarDetalles(id);
};

const conControlAbierto = async (id, callback) => {
  if (!enteroPositivo(id)) {
    throw new HttpError(400, "ID de control inválido");
  }

  const db = await pool.getConnection();

  try {
    await db.beginTransaction();

    const [rows] = await db.query(
      `SELECT *
         FROM inventario_control
         WHERE idcontrol = ?
         FOR UPDATE`,
      [id],
    );

    const control = rows[0];

    if (!control) {
      throw new HttpError(404, "Control no encontrado");
    }

    if (control.estado !== "ABIERTO") {
      throw new HttpError(409, "No se puede modificar un control finalizado");
    }

    const resultado = await callback(db, control);

    await db.commit();

    return resultado;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
};

const crearDetalle = async (id, data) => {
  if (!enteroPositivo(data.codigo_idcodigo)) {
    throw new HttpError(400, "Código de producto inválido");
  }

  if (!cantidadValida(data.stock_fisico)) {
    throw new HttpError(400, "Stock físico inválido");
  }

  if (
    data.aplicar_ajuste !== undefined &&
    !booleanoValido(data.aplicar_ajuste)
  ) {
    throw new HttpError(400, "Aplicar ajuste inválido");
  }

  return this.conControlAbierto(id, async (db, control) => {
    const stock = await Model.obtenerStock(
      control.sucursal_idsucursal,
      data.codigo_idcodigo,
      db,
    );

    if (!stock) {
      throw new HttpError(
        404,
        "El producto no tiene registro de stock en esta sucursal",
      );
    }

    const stockSistema = Number(stock.cantidad);
    const stockFisico = Number(data.stock_fisico);

    const diferencia = Number((stockFisico - stockSistema).toFixed(2));

    const iddetalle = await Model.crearDetalle(db, {
      control: control.idcontrol,
      sucursal: control.sucursal_idsucursal,
      codigo: data.codigo_idcodigo,
      stock_sistema: stockSistema,
      stock_fisico: stockFisico,
      diferencia,
      aplicar_ajuste: data.aplicar_ajuste ? 1 : 0,
      observaciones: data.observaciones ?? null,
    });

    return Model.obtenerDetalle(id, iddetalle, db);
  });
};

const actualizarDetalle = async (id, iddetalle, data) => {
  return this.conControlAbierto(id, async (db) => {
    const detalle = await Model.obtenerDetalle(id, iddetalle, db);

    if (!detalle) {
      throw new HttpError(404, "Detalle no encontrado");
    }

    const stockFisico =
      data.stock_fisico !== undefined
        ? data.stock_fisico
        : detalle.stock_fisico;

    if (!cantidadValida(stockFisico)) {
      throw new HttpError(400, "Stock físico inválido");
    }

    if (
      data.aplicar_ajuste !== undefined &&
      !booleanoValido(data.aplicar_ajuste)
    ) {
      throw new HttpError(400, "Aplicar ajuste inválido");
    }

    const diferencia = Number(
      (Number(stockFisico) - Number(detalle.stock_sistema)).toFixed(2),
    );

    await Model.actualizarDetalle(db, id, iddetalle, {
      stock_fisico: Number(stockFisico),
      diferencia,
      aplicar_ajuste:
        data.aplicar_ajuste !== undefined
          ? Number(Boolean(data.aplicar_ajuste))
          : detalle.aplicar_ajuste,
      observaciones:
        data.observaciones !== undefined
          ? data.observaciones
          : detalle.observaciones,
    });

    return Model.obtenerDetalle(id, iddetalle, db);
  });
};

const eliminarDetalle = async (id, iddetalle) => {
  return this.conControlAbierto(id, async (db) => {
    const afectados = await Model.eliminarDetalle(db, id, iddetalle);

    if (!afectados) {
      throw new HttpError(404, "Detalle no encontrado");
    }

    return { eliminado: true };
  });
};

module.exports = {
    listar,
    obtener,
    crear,
    actualizar,
    finalizar,
    listarDetalles,
    conControlAbierto,
    crearDetalle,
    actualizarDetalle,
    eliminarDetalle,
}