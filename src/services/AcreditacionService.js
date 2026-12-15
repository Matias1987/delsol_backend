const db = require("../database/Acreditacion");
const { obtener_caja_nro_v2 } = require("../database/Caja");
const { doTransaction } = require("../database/helpers/queriesHelper");
const { crearIngresoV2 } = require("../database/Ingreso");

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
    console.log("id ingreso:" + idingreso)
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
  await db.listar(data, resp=>callback(resp))
};

module.exports = { crear, listar };
