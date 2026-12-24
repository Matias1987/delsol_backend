const FECHA_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
const MONTO_REGEX = /^\d{1,14}(\.\d{1,6})?$/;

function normalizarDescripcion(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  if (typeof valor !== "string") {
    return null;
  }

  const descripcion = valor.trim();

  return descripcion || null;
}

function normalizarReferencia(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  if (typeof valor !== "string" && typeof valor !== "number") {
    return null;
  }

  const referencia = String(valor).trim();

  return referencia || null;
}

function validarFecha(fecha) {
  if (typeof fecha !== "string") return false;

  const match = FECHA_REGEX.exec(fecha);

  if (!match) return false;

  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);

  if (anio < 1000 || anio > 9999) return false;

  const date = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    date.getUTCFullYear() === anio &&
    date.getUTCMonth() === mes - 1 &&
    date.getUTCDate() === dia
  );
}

function normalizarMonto(monto) {
  if (typeof monto !== "string") return null;

  const valor = monto.trim();

  if (!MONTO_REGEX.test(valor)) return null;

  const [entero, decimal = ""] = valor.split(".");

  const enteroNormalizado =
    entero.replace(/^0+(?=\d)/, "");

  if (enteroNormalizado.length > 14) return null;

  const decimalNormalizado = decimal.padEnd(6, "0");

  if (!/[1-9]/.test(enteroNormalizado + decimalNormalizado)) {
    return null;
  }

  return `${enteroNormalizado}.${decimalNormalizado}`;
}

function normalizarIdTarjeta(valor) {
  if (
    typeof valor !== "number" &&
    typeof valor !== "string"
  ) {
    return null;
  }

  if (
    typeof valor === "string" &&
    !/^[1-9]\d*$/.test(valor)
  ) {
    return null;
  }

  const id = Number(valor);

  return Number.isSafeInteger(id) &&
    id > 0 &&
    id <= 2147483647
    ? id
    : null;
}

function validarImportacion(movimientos) {
  if (
    !Array.isArray(movimientos) ||
    movimientos.length === 0 ||
    movimientos.length > 200
  ) {
    return {
      valido: false,
      errores: [
        "Debes enviar entre 1 y 200 acreditaciones",
      ],
      movimientos: [],
    };
  }

  const errores = [];
  const normalizados = [];

  movimientos.forEach((item, index) => {
    const fila = index + 1;

    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item)
    ) {
      errores.push(`Fila ${fila}: movimiento inválido`);
      return;
    }

    const erroresFila = [];

    if (!validarFecha(item.fecha)) {
      erroresFila.push("fecha inválida");
    }

    const hora = item.hora ?? "00:00:00";

    if (
      typeof hora !== "string" ||
      !HORA_REGEX.test(hora)
    ) {
      erroresFila.push("hora inválida");
    }

    const monto = normalizarMonto(item.monto);

    if (!monto) {
      erroresFila.push("importe inválido");
    }

    if (item.tipo_movimiento !== "ACREDITACION") {
      erroresFila.push(
        "el movimiento no es una acreditación"
      );
    }

    // NUEVA VALIDACIÓN
    const fk_tarjeta = normalizarIdTarjeta(
      item.fk_tarjeta
    );

    if (fk_tarjeta === null) {
      erroresFila.push(
        "debes seleccionar una tarjeta válida"
      );
    }

    if (erroresFila.length > 0) {
      errores.push(
        `Fila ${fila}: ${erroresFila.join(", ")}`
      );

      return;
    }

    normalizados.push({
      fecha: `${item.fecha} ${hora}`,
      monto,
      fk_tarjeta,
      referencia: normalizarReferencia(item.referencia),
      descripcion: normalizarDescripcion(item.descripcion),
    });
  });

  return {
    valido: errores.length === 0,
    errores,
    movimientos: normalizados,
  };
}

module.exports = {
  validarImportacion,
};