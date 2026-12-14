const db = require("../database/Acreditacion");
const { doTransaction } = require("../database/helpers/queriesHelper");

const crear = async (data) => {
  if (Number(data.monto) <= 0) {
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

  const __logic = async (connection) => {
    const [result] = await db.crear(connection, data);
    //create ingreso
    //todo

    //store idingreo

    const idingreso = 0; //to do

    await db.update_fkingreso(result.insertId, idingreso);

    return result.insertId;
  };

  doTransaction(__logic, (response) => {
    return response.data;
  });
};

const listar = async (data) => {
  return await db.listar(data);
};

module.exports = { crear, listar };
