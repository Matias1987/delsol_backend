const crear = async(data) => {
    const {
      numero_cheque,
      tipo_cheque,
      banco_emisor,
      titular,
      monto,
      fecha_emision,
      fecha_pago,
    } = data;

    const camposObligatorios = {
      numero_cheque,
      tipo_cheque,
      banco_emisor,
      titular,
      monto,
      fecha_emision,
      fecha_pago,
    };

    for (const [campo, valor] of Object.entries(camposObligatorios)) {
      if (valor === undefined || valor === null || valor === "") {
        const error = new Error(`El campo ${campo} es obligatorio`);
        error.status = 400;
        throw error;
      }
    }

    if (!["COMUN", "DIFERIDO"].includes(tipo_cheque)) {
      const error = new Error("Tipo de cheque inválido");
      error.status = 400;
      throw error;
    }

    if (
      typeof monto !== "number" ||
      !Number.isFinite(monto) ||
      monto <= 0
    ) {
      const error = new Error("El monto debe ser mayor a cero");
      error.status = 400;
      throw error;
    }

    const fechaValida = (valor) => {
      if (typeof valor !== "string") return false;

      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
      if (!match) return false;

      const [, y, m, d] = match;
      const fecha = new Date(Date.UTC(+y, +m - 1, +d));

      return (
        fecha.getUTCFullYear() === +y &&
        fecha.getUTCMonth() === +m - 1 &&
        fecha.getUTCDate() === +d
      );
    };

    if (!fechaValida(fecha_emision) || !fechaValida(fecha_pago)) {
      const error = new Error("Las fechas deben tener formato YYYY-MM-DD válido");
      error.status = 400;
      throw error;
    }

    if (fecha_pago < fecha_emision) {
      const error = new Error(
        "La fecha de pago no puede ser anterior a la emisión"
      );
      error.status = 400;
      throw error;
    }

    //const idcheque = await ChequeModel.crear(data);

    //return ChequeModel.obtenerPorId(idcheque);
  }