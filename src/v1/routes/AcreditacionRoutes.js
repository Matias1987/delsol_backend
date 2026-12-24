// routes/acreditacion.routes.js

const express = require("express");

const multer = require("multer");

const router = express.Router();

const AcreditacionController = require("../../controllers/AcreditacionController");

const TIPOS = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!TIPOS.includes(file.mimetype)) {
      return cb(new Error("Formato de imagen no permitido"));
    }

    cb(null, true);
  },
});

router.post("/crear", AcreditacionController.crear);
router.get("/listar", AcreditacionController.listar);
router.get("/listar/mes", AcreditacionController.listar_mes);
//not yet
router.get("/:id", AcreditacionController.obtenerPorId);

router.post("/analizar-imagen", upload.single("imagen"), async (req, res) => {
  AcreditacionController.analizar_imagen(req, res);
});

router.post("/importar/", AcreditacionController.importar);

// Manejo de errores de carga
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message: "La imagen supera los límites permitidos",
    });
  }

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  next();
});

module.exports = router;
