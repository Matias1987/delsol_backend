const crear = async(req, res) => {
    try {
      const cheque = await ChequeService.crear(req.body);

      return res.status(201).json({
        success: true,
        message: "Cheque registrado correctamente",
        data: cheque,
      });

    } catch (error) {
      console.error("Error al registrar cheque:", error);

      return res.status(error.status || 500).json({
        success: false,
        message:
          error.status
            ? error.message
            : "Error interno al registrar el cheque",
      });
    }
  }