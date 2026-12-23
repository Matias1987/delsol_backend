const ejecutar = (fn) => async (req, res) => {
  try {
    const resultado = await fn(req);

    res.status(resultado.status || 200).json({
      success: true,
      data: resultado.data,
    });
  } catch (error) {
    console.error(error);

    let status = error.status || 500;
    let message = error.message;

    if (error.code === "ER_DUP_ENTRY") {
      status = 409;
      message = "El producto ya está registrado en el control";
    }

    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      status = 400;
      message = "La referencia indicada no existe";
    }

    res.status(status).json({
      success: false,
      message:
        status === 500
          ? "Error interno del servidor"
          : message,
    });
  }
};

exports.listar = ejecutar(async (req) => ({
  data: await Service.listar(req.query),
}));

exports.obtener = ejecutar(async (req) => ({
  data: await Service.obtener(req.params.id),
}));

exports.crear = ejecutar(async (req) => ({
  status: 201,
  data: await Service.crear(req.body),
}));

exports.actualizar = ejecutar(async (req) => ({
  data: await Service.actualizar(req.params.id, req.body),
}));

exports.finalizar = ejecutar(async (req) => ({
  data: await Service.finalizar(req.params.id),
}));

exports.listarDetalles = ejecutar(async (req) => ({
  data: await Service.listarDetalles(req.params.id),
}));

exports.crearDetalle = ejecutar(async (req) => ({
  status: 201,
  data: await Service.crearDetalle(
    req.params.id,
    req.body
  ),
}));

exports.actualizarDetalle = ejecutar(async (req) => ({
  data: await Service.actualizarDetalle(
    req.params.id,
    req.params.iddetalle,
    req.body
  ),
}));

exports.eliminarDetalle = ejecutar(async (req) => ({
  data: await Service.eliminarDetalle(
    req.params.id,
    req.params.iddetalle
  ),
}));