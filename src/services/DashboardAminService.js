const DashboardModel = require("../database/DashboardAdmin");

const obtenerMesActualArgentina = () => {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const anio = partes.find((p) => p.type === "year").value;
  const mes = partes.find((p) => p.type === "month").value;

  return `${anio}-${mes}`;
};

const obtenerRangoMes = (mes) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mes);

  if (!match) {
    const error = new Error("El mes debe tener formato YYYY-MM");
    error.status = 400;
    throw error;
  }

  const anio = Number(match[1]);
  const numeroMes = Number(match[2]);

  if (anio < 1000 || anio > 9999) {
    const error = new Error("Año fuera de rango");
    error.status = 400;
    throw error;
  }

  const siguienteAnio = numeroMes === 12 ? anio + 1 : anio;
  const siguienteMes = numeroMes === 12 ? 1 : numeroMes + 1;

  if (siguienteAnio > 9999) {
    const error = new Error("Mes fuera de rango");
    error.status = 400;
    throw error;
  }

  const fechaDesde = `${mes}-01 00:00:00`;

  const fechaHasta =
    [
      String(siguienteAnio).padStart(4, "0"),
      String(siguienteMes).padStart(2, "0"),
    ].join("-") + "-01 00:00:00";

  return { fechaDesde, fechaHasta };
};

const obtenerResumenFinanciero = async (mes) => {
  const mesSeleccionado = mes === undefined ? obtenerMesActualArgentina() : mes;

  const { fechaDesde, fechaHasta } = obtenerRangoMes(mesSeleccionado);

  const resultado = await DashboardModel.obtenerResumenFinanciero(
    fechaDesde,
    fechaHasta,
  );

  return {
    mes: mesSeleccionado,

    acreditaciones: {
      cantidad: Number(resultado.cantidad_acreditaciones),
      total: String(resultado.total_acreditaciones),
    },

    gastos: {
      cantidad: Number(resultado.cantidad_gastos),
      total: String(resultado.total_gastos),
    },

    balance: String(resultado.balance),
  };
};
module.exports = { obtenerResumenFinanciero };
