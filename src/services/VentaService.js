const ventaDB = require("../database/Venta");
const ventaDBExt = require("../database/VentaExt");
const cobroService = require("./CobroService");
const { cobro_inmediato } = require("../lib/global");

const lista_ventas_sucursal_mes = (data, callback) => {
  ventaDB.lista_ventas_sucursal_mes(data, (rows) => {
    callback(rows);
  });
};

const lista_ventas_vendedor_mes = (data, callback) => {
  ventaDB.lista_ventas_vendedor_mes(data, (rows) => {
    callback(rows);
  });
};

const totales_venta_vendedor = (data, callback) => {
  ventaDB.totales_venta_vendedor(data, (rows) => {
    callback(rows);
  });
};

const cambiar_estado_venta = (data, callback) => {
  console.log("cambiar_estado_venta", data);
  if (data.estado == "ANULADO") {
    ventaDBExt.anular_venta({
      idusuario: data.uid_0,
      idventa: data.idventa,
    }, (results) => {
      callback(results);
    });
  } else {
    ventaDB.cambiar_estado_venta(data, (results) => {
      callback(results);
    });
  }

  /* if (data.estado == "ANULADO") {
      //restaurar stock de la venta anulada
      ventaDB.inc_cantidades_stock_venta({ idventa: data.idventa }, (resp) => {
        console.log(
          "Stock restaurado por anulación de venta id: " + data.idventa,
        );

        ventaDB.anular_venta_cobros({ idventa: data.idventa }, (resp) => {
          console.log(
            "Cobros relacionados a venta id " + data.idventa + " anulados",
          );
          callback(results);
        });
      });
    } else {
      callback(results);
    }
  });*/
};
const desc_cantidades_stock_venta = (data, callback) => {
  ventaDB.desc_cantidades_stock_venta(data, (results) => {
    callback(results);
  });
};

const inc_cantidades_stock_venta = (data, callback) => {
  ventaDB.inc_cantidades_stock_venta(data, (results) => {
    callback(results);
  });
};

const obtenerVentas = (callback) => {
  ventaDB.lista_ventas((rows) => {
    callback(rows);
  });
};

const obtenerVentasSucursal = (data, callback) => {
  ventaDB.lista_ventas(data, (rows) => {
    callback(rows);
  });
};

const agregarCobrosVenta = (data, id, callback) => {
  let doCobrar = cobro_inmediato && data.mp;
  doCobrar = doCobrar && (data.mp ? data.mp.total > 0 : false);
  const today = new Date();
  const formattedDate =
    today.getFullYear() +
    "-" +
    String(today.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(today.getDate()).padStart(2, "0");
  if (doCobrar) {
    var params = {
      mp: data.mp,
      tipo: "ingreso",
      monto: data.mp.total,
      caja_idcaja: data.fkcaja,
      usuario_idusuario: data.fkusuario,
      sucursal_idsucursal: data.fksucursal,
      descuento: data.descuento,
      idcliente: data.fkcliente,
      idventa: id,
      fecha: formattedDate, //data.fecha,
      tk: data.tk,
      removeMPRows: true,
    };
    cobroService.agregarCobro(params, (idCobro) => {
      return callback({ idCobro: idCobro, idVenta: id });
    });
  } else {
    return callback({ idVenta: id });
  }
};

const agregarVenta = (data, callback) => {
  ventaDBExt.transaction_insert_venta(data, (response) => {
    if (cobro_inmediato && data.mp && data.mp.total > 0) {
      agregarCobrosVenta(data, response.idventa, (cobrosResponse) => {
        if (cobrosResponse?.error) {
          return callback({
            error: "Error al agregar cobros para la venta",
            details: cobrosResponse.error,
          });
        }
        return callback(cobrosResponse);
      });
    } else {
      return callback(response);
    }
  });
};

const obtenerVenta = (data, callback) => {
  ventaDB.detalle_venta(data, (row) => {
    return callback(row);
  });
};

const obtenerVentaMP = (idventa, callback) => {
  ventaDB.lista_venta_mp(idventa, (row) => {
    return callback(row);
  });
};

const obtenerVentaMPCtaCte = (idventa, callback) => {
  ventaDB.lista_venta_mp_cta_cte(idventa, (row) => {
    return callback(row);
  });
};

const lista_venta_sucursal_estado = (data, callback) => {
  ventaDB.lista_venta_sucursal_estado(data, (rows) => {
    const result = procesar_ventas(rows);

    return callback(result);
  });
};

const procesar_ventas = (rows) => {
  if (!rows) {
    return rows;
  }
  const result = [];
  let lastId = -1;
  let parent = null;
  let key = 0;
  rows.forEach((row) => {
    if (+lastId != +row.idventa) {
      parent = null;
      if ((+row.tipo == 7 || +row.tipo == 8) && +row.idtrabajo < 0) {
        return;
      }

      if (+row.tipo == 7 || +row.tipo == 8) {
        parent = { ...row, isParent: 1, key: key, children: [] };
        result.push(parent);
        key++;
      }
    }
    const childNode = { ...row, isParent: 0, key: key };

    if (parent) {
      parent.children.push(childNode);
    } else {
      result.push(childNode);
    }

    lastId = row.idventa;
    key++;
  });
  return result;
};

const editarVenta = (req, res) => {};

const lista_venta_item = (data, callback) => {
  ventaDB.lista_venta_item(data, (rows) => {
    return callback(rows);
  });
};

const cambiar_venta_sucursal_deposito = (en_laboratorio, idventa, callback) => {
  ventaDB.cambiar_venta_sucursal_deposito(en_laboratorio, idventa, (resp) => {
    return callback(resp);
  });
};

const obtener_datos_pagare = (data, callback) => {
  ventaDB.obtener_datos_pagare(data, (data) => {
    return callback(data);
  });
};

const obtener_lista_pagares = (data, callback) => {
  ventaDB.obtener_lista_pagares(data, (rows) => {
    return callback(rows);
  });
};

const obtener_categorias_productos_venta = (data, callback) => {
  ventaDB.obtener_categorias_productos_venta(data, (rows) => {
    return callback(rows);
  });
};

const cambiar_responsable = (data, callback) => {
  ventaDB.cambiar_responsable(data, (resp) => {
    callback(resp);
  });
};

const cambiar_destinatario = (data, callback) => {
  ventaDB.cambiar_destinatario(data, (resp) => {
    callback(resp);
  });
};

const obtener_ventas_subgrupo = (data, callback) => {
  ventaDB.obtener_ventas_subgrupo(data, (resp) => {
    callback(resp);
  });
};

const obtener_ventas_mes_vendedor = (data, callback) => {
  ventaDBExt.ventas_mes_vendedor(data, (resp) => {
    callback(resp);
  });
};

module.exports = {
  obtener_ventas_subgrupo,
  cambiar_destinatario,
  cambiar_responsable,
  lista_venta_item,
  obtenerVentas,
  obtenerVentasSucursal,
  agregarVenta,
  obtenerVenta,
  editarVenta,
  obtenerVentaMP,
  lista_venta_sucursal_estado,
  cambiar_estado_venta,
  obtenerVentaMPCtaCte,
  cambiar_venta_sucursal_deposito,
  desc_cantidades_stock_venta,
  inc_cantidades_stock_venta,
  obtener_datos_pagare,
  obtener_lista_pagares,
  obtener_categorias_productos_venta,
  totales_venta_vendedor,
  lista_ventas_vendedor_mes,
  lista_ventas_sucursal_mes,
  obtener_ventas_mes_vendedor,
};
