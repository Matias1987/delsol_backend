const db = require("../database/Acreditacion");
const { obtener_caja_nro_v2 } = require("../database/Caja");
const { doTransaction } = require("../database/helpers/queriesHelper");
const { crearIngresoV2 } = require("../database/Ingreso");
const {
  validarImportacion,
} = require("../database/validator/acreditacionImportacion.validator");
const { formatDateTime } = require("../lib/helpers");

const crear = async (data) => {
  /*if (Number(data.monto) <= 0) {
    throw new Error("Monto inválido");
  }

  if (data.tipo_origen !== "TARJETA" && data.tipo_origen !== "OBRA_SOCIAL") {
    throw new Error("Tipo de origen inválido");
  }

  if (data.tipo_origen === "TARJETA" && !data.fk_tarjeta) {
    throw new Error("Debe seleccionar una tarjeta");
  }

  if (data.tipo_origen === "OBRA_SOCIAL" && !data.fk_obra_social) {
    throw new Error("Debe seleccionar una obra social");
  }
*/
  const __logic = async (connection) => {
    const { idcaja } = await obtener_caja_nro_v2(
      { nro: 3, idsucursal: data.idsucursal },
      connection,
    );

    const id = await db.crear(connection, { ...data, idcaja });

    const idingreso = await crearIngresoV2(connection, {
      idcaja,
      fuente: "acreditacion",
      monto: data.monto,
    });
    console.log("id ingreso:" + idingreso);
    await db.update_fkingreso(id, idingreso, connection);

    return id;
  };

  doTransaction(__logic, (response, error) => {
    console.log(response);
    if (error) {
      console.log(error);
    }
    return response.data;
  });
};

const listar = async (data, callback) => {
  await db.listar(data, (resp) => callback(resp));
};

async function listar_mes(filtros = {}, callback) {
  const hoy = new Date();

  const fechaDesde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

  const fechaHasta = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);

  db.listar(
    {
      ...filtros,
      fechaDesde: formatDateTime(fechaDesde),
      fechaHasta: formatDateTime(fechaHasta),
    },
    (response) => {
      callback(response);
    },
  );
}

const TIPOS = new Set([
  "ACREDITACION",
  "TRANSFERENCIA",
  "DEPOSITO",
  "DEBITO",
  "DESCONOCIDO",
]);

const FECHA_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTO_REGEX = /^\d+(\.\d{1,6})?$/;

function fechaValida(valor) {
  if (typeof valor !== "string") return false;

  const match = FECHA_REGEX.exec(valor);

  if (!match) return false;

  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);

  const fecha = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

function validarMovimiento(movimiento) {
  const errores = [];

  if (!fechaValida(movimiento.fecha)) {
    errores.push("Fecha inválida");
  }

  if (
    typeof movimiento.monto !== "string" ||
    !MONTO_REGEX.test(movimiento.monto) ||
    !Number.isFinite(Number(movimiento.monto)) ||
    Number(movimiento.monto) <= 0
  ) {
    errores.push("Importe inválido");
  }

  if (!TIPOS.has(movimiento.tipo_movimiento)) {
    errores.push("Tipo de movimiento desconocido");
  }

  return {
    ...movimiento,
    validacion: {
      valido: errores.length === 0,
      errores,
    },
  };
}

function validarAnalisis(resultado) {
  if (!resultado || !Array.isArray(resultado.movimientos)) {
    throw new Error("Estructura de análisis inválida");
  }

  if (resultado.movimientos.length > 200) {
    throw new Error("Demasiados movimientos detectados");
  }

  return {
    ...resultado,
    movimientos: resultado.movimientos.map(validarMovimiento),
  };
}

const importar = async (movimientos, idcuenta, callback) => {
  
  const validacion = validarImportacion(movimientos);

  if (!validacion.valido) {
    const error = new Error("Se encontraron errores en las acreditaciones");

    error.status = 400;
    error.detalles = validacion.errores;

    throw error;
  }

  const __logic = async (connection) => {
    
    const { idcaja } = await obtener_caja_nro_v2(
      { nro: 3, idsucursal: 0 },
      connection,
    );
    const ids = [];
    for (const movimiento of validacion.movimientos) {
      /**
       * data.monto,
      data.tipo_origen,
      data.fk_tarjeta,
      data.fk_obra_social,
      data.fk_cuenta_bancaria,
      data.referencia,
      data.observaciones,
      data.idcaja,
       */
      const id = await db.crear(connection, {
        idcaja,
        monto: movimiento.monto,
        tipo_origen: "TARJETA",
        fk_tarjeta: movimiento.fk_tarjeta,
        fk_obra_social: null,
        fk_cuenta_bancaria: idcuenta,
        referencia: movimiento.referencia,
        observaciones: movimiento.descripcion,
        fecha: movimiento.fecha,
      });

      ids.push(id);

      const idingreso = await crearIngresoV2(connection, {
        idcaja,
        fuente: "acreditacion",
        monto: movimiento.monto,
      });
      await db.update_fkingreso(id, idingreso, connection);
    }

    return ids;
  };

  doTransaction(__logic, (response, error) => {
    console.log(response);
    if (error) {
      console.log(error);
    }
    callback(response.data);
  });
};

module.exports = { crear, listar, listar_mes, validarAnalisis, importar };
