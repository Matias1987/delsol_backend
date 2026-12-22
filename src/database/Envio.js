const mysql_connection = require("../lib/mysql_connection");
const { doTransaction } = require("./helpers/queriesHelper");

const envio_queries = require("./queries/envioQueries");
const { registrarMovimientos } = require("./MovimientoStock");
const pedidoDB = require("./Pedido");
const obtenerEnvios = (callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(
    `SELECT 
    e.sucursal_idsucursal,
    DATE_FORMAT(e.fecha, '%d-%m-%y') AS 'fecha', 
    e.cantidad_total,
    e.idenvio,
    s.nombre AS 'sucursal',
    s1.nombre AS 'origen',
    e.estado
    FROM envio e, sucursal s, sucursal s1 WHERE 
	 e.sucursal_idsucursal = s.idsucursal AND 
	 e.sucursal_origen = s1.idsucursal
	 order by e.idenvio desc;`,
    (err, results) => {
      return callback(results);
    },
  );
  connection.end();
};

const agregar_envio_v2 = async (data, callback) => {
  const {
    sucursal_idsucursal,
    usuario_idusuario,
    cantidad_total,
    id_sucursal_origen,
    items,
    id_pedido,
  } = data;

  const _id_pedido = id_pedido ?? null;

  const _logic = async (connection) => {
    /**
     * si el envio es de un pedido y el pedido fue anulado no realizar el envio
     */

    if (_id_pedido) {
      const estado = await pedidoDB.get_estado_pedido(_id_pedido, connection);

      if (estado != "GENERADO" && estado != "PENDIENTE") {
        return { err: 1, msg: "PEDIDO ANULADO O NO ENCONTRADO" };
      }
    }

    // 1. Crear envío
    const queryInsertEnvio = `
      INSERT INTO envio (
        sucursal_idsucursal,
        usuario_idusuario,
        cantidad_total,
        sucursal_origen,
        id_pedido
      )
      VALUES (?,?,?,?,?)
    `;

    console.log(
      connection.format(queryInsertEnvio, [
        sucursal_idsucursal,
        usuario_idusuario,
        cantidad_total,
        id_sucursal_origen,
        _id_pedido,
      ]),
    );

    const [envioResult] = await connection.query(queryInsertEnvio, [
      sucursal_idsucursal,
      usuario_idusuario,
      cantidad_total,
      id_sucursal_origen,
      _id_pedido,
    ]);

    const envioId = envioResult.insertId;

    // 2. Insertar detalle del envío
    const itemsValues = items.map((item) => [
      envioId,
      item.codigo_idcodigo,
      item.cantidad,
    ]);

    const queryItems = `
      INSERT INTO envio_has_stock (
        envio_idenvio,
        codigo_idcodigo,
        cantidad
      )
      VALUES ?
    `;

    const [insertItemsResponse] = await connection.query(queryItems, [
      itemsValues,
    ]);

    // 3. Registrar movimientos de stock
    const movimientos = items.map((item) => ({
      productoId: item.codigo_idcodigo,
      sucursalId: id_sucursal_origen,
      usuarioId: usuario_idusuario,

      // egreso de stock
      tipo: "TRANSFERENCIA_SALIDA",

      // negativo porque sale de la sucursal origen
      cantidad: -Number(item.cantidad),

      referenciaTabla: "envio",
      referenciaId: envioId,

      observaciones: `Envío a sucursal ${sucursal_idsucursal}`,
    }));

    const movimientosRegistrados = await registrarMovimientos(
      movimientos,
      connection,
    );

    if (_id_pedido) {
      await pedidoDB.do_cambiar_estado_pedido(
        {
          nuevoEstado: "TERMINADO",
          pedidoId: _id_pedido,
        },
        connection,
      );
    }

    return {
      insertId: envioId,
      insertItemsResponse,
      movimientosRegistrados,
    };
  };

  doTransaction(_logic, (response) => {
    console.log("response agregar_envio_v2", response);
    if(response.data.err)
    {
      return callback({err:1, msg:"error al agregar envio"})
    }
    return callback(response.data.insertId);
  });
};

const detalle_envio = (idenvio, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(envio_queries.queryDetalleEnvio(idenvio), (err, results) => {
    return callback(results);
  });
  connection.end();
};

const lista_envios = (callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(envio_queries.queryListaEnvios(), (err, results) => {
    return callback(results);
  });
  connection.end();
};

const obtener_envios_codigo = (idcodigo, callback) => {
  const query = `SELECT ehs.envio_idenvio AS 'nroenvio', ehs.cantidad , s.nombre as 'sucursal'
    FROM envio_has_stock ehs, sucursal s, envio e WHERE ehs.codigo_idcodigo = ${idcodigo} and ehs.envio_idenvio = e.idenvio and e.sucursal_idsucursal = s.idsucursal ;`;
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, results) => {
    return callback(results);
  });
  connection.end();
};

const obtener_envios_pendientes_sucursal = (idsucursal, callback) => {
  const query = `SELECT e.idenvio, e.cantidad_total , DATE_FORMAT(e.fecha, '%d-%m-%Y')  as 'fecha' 
    FROM envio e WHERE e.sucursal_idsucursal=${idsucursal} AND e.estado<>'INGRESADO' and e.anulado<>1;`;
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const cargarEnvioV2 = async (
  idenvio,
  idsucursal,
  callback,
  idusuario = -1,
  idpedido = null,
) => {
  const query_select_envio = `select e.idenvio from envio e where e.idenvio=? and e.estado='GENERADO'`;
  const query_insert_stock = `INSERT ignore INTO stock (codigo_idcodigo,sucursal_idsucursal,cantidad)
        ( SELECT ehs.codigo_idcodigo, ? , 0 FROM envio_has_stock ehs WHERE ehs.envio_idenvio =? ) `;
  const update_envio = `update envio e set e.estado = 'INGRESADO' where e.idenvio = ?;`;
  const query_envio_items = `SELECT ehs.idenvio_has_stock, ehs.codigo_idcodigo, ehs.cantidad FROM envio_has_stock ehs WHERE ehs.envio_idenvio = ?;`;

  const __logic = async (connection) => {
    await connection.query(query_select_envio, [idenvio]);
    await connection.query(query_insert_stock, [idsucursal, idenvio]);
    const [envioItems] = await connection.query(query_envio_items, [idenvio]);

    await registrarMovimientos(
      envioItems.map((item) => ({
        productoId: item.codigo_idcodigo,
        sucursalId: idsucursal,
        usuarioId: idusuario,
        cantidad: item.cantidad,
        tipo: "TRANSFERENCIA_ENTRADA",
        referenciaTabla: "envio",
      })),
      connection,
    );

    await connection.query(update_envio, [idenvio]);

    return 1;
  };

  doTransaction(__logic, callback);
};

const anular_envio_v2 = async (idenvio, callback, idusuario = -1) => {
  console.log("anular_envio_v2", idenvio, idusuario);
  const query_select_envio = `select e.estado, e.sucursal_origen from envio e where e.idenvio=?;`;
  const query_update_envio = `update envio e set e.anulado = 1, e.estado='ANULADO' where e.idenvio=?;`;
  const query_envio_items = `SELECT ehs.idenvio_has_stock, ehs.codigo_idcodigo, ehs.cantidad FROM envio_has_stock ehs WHERE ehs.envio_idenvio = ?;`;
  const __logic = async (connection) => {
    const [envioRows] = await connection.query(query_select_envio, [idenvio]);
    if (envioRows.length < 1) {
      return { msg: "error - envio no encontrado", status: "error" };
    }
    const _envio = envioRows[0];
    if (_envio.estado !== "GENERADO") {
      return { msg: "error - estado incorrecto", status: "error" };
    }
    await connection.query(query_update_envio, [idenvio]);
    const [envioItems] = await connection.query(query_envio_items, [idenvio]);
    await registrarMovimientos(
      envioItems.map((item) => ({
        productoId: item.codigo_idcodigo,
        sucursalId: _envio.sucursal_origen,
        usuarioId: idusuario,
        cantidad: item.cantidad,
        tipo: "TRANSFERENCIA_ANULACION",
        referenciaTabla: "envio",
      })),
      connection,
    );
    return { msg: "envio anulado correctamente", status: "success" };
  };

  doTransaction(__logic, (resp) => {
    console.log(resp);
    callback(resp);
  });
};

const search_stock_envio = (data, callback) => {
  const tags = (data.tags.length > 0 ? data.tags : [`'-'`]).map(
    (t) => `'${t}'`,
  );

  const tags_count = data.tags.length - 1;

  const q_local = data.conStockOrigen ? " s1.cantidad>0 " : " true ";
  const q_dest = data.sinStockDestino ? " s.cantidad<1 " : " true ";

  const query = `
                SELECT 
                f.nombre_largo AS 'familia',
                sf.nombre_largo AS 'subfamilia',
                g.nombre_largo AS 'grupo',
                sg.nombre_largo AS 'subgrupo',
                c.codigo, 
                c.descripcion, 
                c.cantidad,
                c.idcodigo,
                if(s.cantidad IS NULL, 0 , s.cantidad) AS 'cantidad_destino'
                FROM 
                subgrupo sg, 
                grupo g,
                subfamilia sf, 
                familia f,
                (SELECT _c.codigo, _c.descripcion, s1.cantidad, _c.idcodigo, _c.subgrupo_idsubgrupo  FROM codigo _c INNER JOIN stock s1 ON s1.codigo_idcodigo = _c.idcodigo AND s1.sucursal_idsucursal=${data.sucursal_origen} and ${q_local}) c
                LEFT JOIN stock s ON s.codigo_idcodigo=c.idcodigo AND s.sucursal_idsucursal=${data.sucursal_destino} and ${q_dest}
                WHERE 
                (
                    case when ${data.tags.length}<1 then TRUE ELSE 
                        c.idcodigo IN 
                        (
                            SELECT m.fk_codigo FROM (
                                SELECT COUNT(cht.fk_etiqueta) AS 'cnt', cht.fk_codigo 
                                FROM codigo_has_tag cht 
                                WHERE cht.fk_etiqueta IN (${tags}) GROUP BY cht.fk_codigo 
                            ) m WHERE m.cnt > ${tags_count}
                        )
                    end
                )
                AND 
                c.subgrupo_idsubgrupo = sg.idsubgrupo AND 
                sg.grupo_idgrupo = g.idgrupo AND 
                g.subfamilia_idsubfamilia = sf.idsubfamilia AND 
                sf.familia_idfamilia = f.idfamilia AND 
                (case when '${data.filtro}'<>'-1' then c.codigo like '%${data.filtro}%' else true end) AND 
                (case when '${data.idsubfamilia}'<>'-1' then sf.idsubfamilia=${data.idsubfamilia} ELSE TRUE END ) AND 
                (case when '${data.idfamilia}'<>'-1' then f.idfamilia=${data.idfamilia} ELSE TRUE END ) AND 
                (case when '${data.idsubgrupo}'<>'-1' then c.subgrupo_idsubgrupo=${data.idsubgrupo} ELSE TRUE END) AND 
                (case when '${data.idgrupo}'<>'-1' then sg.grupo_idgrupo=${data.idgrupo} ELSE TRUE END )
                ;
                `;
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, resp) => {
    callback(resp);
  });
  connection.end();
};

module.exports = {
  search_stock_envio,
  anular_envio_v2,
  cargarEnvioV2,
  obtener_envios_pendientes_sucursal,
  detalle_envio,
  lista_envios,
  obtenerEnvios,
  obtener_envios_codigo,
  agregar_envio_v2,
};

//cargar envio en la sucursal destino
/*
const cargarEnvio = (idenvio, idsucursal, callback, idusuario = -1) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(
    `select e.idenvio from envio e where e.idenvio=${idenvio} and e.estado='GENERADO'`,
    (err, _resp) => {
      if (_resp.length < 1) {
        callback(_resp);
        //ERROR, INSER EVENT ABOUT WHAT HAPPENED
        connection.query(
          `INSERT INTO evento ( detalle, fk_usuario, fk_sucursal, ref_id, tipo)  VALUES ( 'ERROR CARGAR ENVIO',NULL, ${idsucursal}, ${idenvio}, 'ENVIO ERROR');`,
        );

        connection.end();
        return;
      }
      connection.query(
        `INSERT ignore INTO stock (codigo_idcodigo,sucursal_idsucursal,cantidad)
        ( SELECT ehs.codigo_idcodigo, ${idsucursal} , 0 FROM envio_has_stock ehs WHERE ehs.envio_idenvio =${idenvio} ) `,
        (err, resp) => {
          connection.query(
            `UPDATE stock s, envio_has_stock ehs SET s.cantidad = s.cantidad + ehs.cantidad, modified_by=${idusuario}
            WHERE s.sucursal_idsucursal = ${idsucursal} AND ehs.codigo_idcodigo = s.codigo_idcodigo AND ehs.envio_idenvio = ${idenvio};`,
            (err, resp) => {
              callback(resp);
              connection.query(
                `update envio e set e.estado = 'INGRESADO' where e.idenvio = ${idenvio};`,
              );
              connection.end();
            },
          );
        },
      );
    },
  );
};
*/
/*
const anular_envio = (idenvio, callback, idusuario = -1) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(
    `select e.estado, e.sucursal_origen from envio e where e.idenvio=${idenvio};`,
    (err, rows) => {
      if (rows.length > 0) {
        if (rows[0].estado == "GENERADO") {
          connection.query(
            `update envio e set e.anulado = 1, e.estado='ANULADO' where e.idenvio=${idenvio};`,
            (err, resp) => {
              //callback(resp)
            },
          );

          connection.query(
            `UPDATE stock s, envio_has_stock ehs SET s.cantidad = s.cantidad + ehs.cantidad, s.modified_by=${idusuario}
                WHERE s.sucursal_idsucursal = ${rows[0].sucursal_origen} AND ehs.codigo_idcodigo = s.codigo_idcodigo AND ehs.envio_idenvio = ${idenvio};`,
            (err, resp) => {
              callback(resp);
            },
          );
        }
      } else {
        callback({ msg: "error - estado incorrecto", status: "error" });
      }

      connection.end();
    },
  );
};
*/
