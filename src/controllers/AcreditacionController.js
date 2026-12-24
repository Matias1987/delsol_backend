const service = require("../services/AcreditacionService");

const crear = async (req, res) => {
  try {
    const result = await service.crear(req.body);

    return res.status(201).json({
      ok: true,
      ...result,
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      message: error.message,
    });
  }
};
const listar = async (req, res) => {
  try {
    await service.listar(req.query, (result) => {
      console.log("result::::");
      console.log(JSON.stringify(result));
      return res.status(201).json({
        ok: true,
        ...result,
      });
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      message: error.message,
    });
  }
};
const listar_mes = async (req, res) => {
  try {
    await service.listar_mes(req.query, (result) => {
      console.log("result::::");
      console.log(JSON.stringify(result));
      return res.status(201).json({
        ok: true,
        ...result,
      });
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      message: error.message,
    });
  }
};

const validarFirma = (buffer) => {
  if (!buffer || buffer.length < 12) return false;

  const jpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  const png = buffer
    .subarray(0, 8)
    .equals(Buffer.from("89504e470d0a1a0a", "hex"));

  const webp =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  return jpg || png || webp;
};

const analizar_imagen = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Debes enviar una imagen",
    });
  }

  if (!validarFirma(req.file.buffer)) {
    return res.status(400).json({
      success: false,
      message: "El archivo no contiene una imagen válida",
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);

  try {
    const formData = new FormData();

    const blob = new Blob([req.file.buffer], { type: req.file.mimetype });

    formData.append("imagen", blob, req.file.originalname);

    const response = await fetch(
      `${process.env.OPENAI_MICROSERVICE_URL}/api/acreditaciones/analizar`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.MICROSERVICE_TOKEN}`,
        },
        body: formData,
        signal: controller.signal,
      },
    );

    const resultado = await response.json();

    if (!response.ok) {
      throw new Error("El microservicio no pudo analizar la imagen");
    }

    const datos = resultado.data ?? resultado;

    if (!Array.isArray(datos.movimientos)) {
      throw new Error("Respuesta inválida del microservicio");
    }

    const datosValidados = service.validarAnalisis(datos);

    return res.json({
      success: true,
      data: datosValidados,
    });
  } catch (error) {
    console.error("Error en análisis bancario:", error.message);

    return res.status(502).json({
      success: false,
      message: "No fue posible completar el análisis de la imagen",
    });
  } finally {
    clearTimeout(timeout);
  }
};

const obtenerPorId = async (req, res) => {};

const importar = async (req, res) => {
  //return res.status(200).json({succes:true, message:"ok", dataReceived:  req.body.movimientos });
  try {
    const { banco_detectado, idcuenta, movimientos } = req.body || {};

    service.importar(movimientos, idcuenta, (resultado) => {
      return res.status(201).json({
        success: true,
        message: "Acreditaciones importadas correctamente",
        data: resultado,
      });
    });
  } catch (error) {
    console.error("Error al importar acreditaciones:", error);

    const status = error.status || 500;

    return res.status(status).json({
      success: false,
      message:
        status === 400 ? error.message : "Error al importar acreditaciones",
      ...(status === 400 && {
        errores: error.detalles,
      }),
    });
  }
};

module.exports = {
  crear,
  listar,
  obtenerPorId,
  listar_mes,
  analizar_imagen,
  importar,
};
