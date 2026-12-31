const { idf_optica } = require("../lib/global");
const {
  doQuery,
  escapeHelper,
  doTransaction,
} = require("./helpers/queriesHelper");
const { obtenerCajaAbierta } = require("./queries/cajaQueries");
const { insertEvento } = require("./queries/eventoQueries");
const UsuarioDB = require("./Usuario");

const caja_exists = (data, callback) => {
  const query = `SELECT c.idcaja FROM caja c WHERE DATE(c.fecha) = DATE('${data.fecha}') AND c.sucursal_idsucursal=${data.idsucursal};`;

  doQuery(query, (resp) => {
    callback(resp.data);
  });
};

const caja_abierta = (idsucursal, callback) => {
  const query = `SELECT c.idcaja AND if(date(c.fecha) = DATE(NOW()),1,0) AS 'actual' FROM caja c WHERE c.estado='ABIERTA' AND c.sucursal_idsucursal=${idsucursal};`;

  doQuery(query, (resp) => {
    const rows = resp.data;
    if (rows != null) {
      if (rows.length > 0) {
        callback({ abierta: 1, current: rows[0].actual == 1 ? 1 : 0 });
      } else {
        callback({ abierta: 0, current: 0 });
      }
    } else {
      callback({ abierta: 0, current: 0 });
    }
  });
};

const obtener_lista_cajas_sucursal = (idsucursal, callback) => {
  doQuery(
    `SELECT c.*, date_format(c.fecha, '%d-%m-%Y') as 'fecha_f'  FROM caja c WHERE c.sucursal_idsucursal=${idsucursal} ORDER BY c.idcaja desc`,
    (resp) => {
      callback(resp.data);
    },
  );
};

const cerrarCaja = (idcaja, callback) => {
  doTransaction(
    (con) => {
      doCerrarCaja(idcaja, con);
    },
    (response) => {
      doQuery(insertEvento("CIERRE CAJA", 0, 0, idcaja, "CAJA"));
      callback(response);
    },
  );
};

const doCerrarCaja = async (idcaja, connection) => {
  return await connection.query(
    `UPDATE caja c SET c.estado='CERRADO', c.control_pendiente=1 WHERE c.idcaja=?`,
    [idcaja],
  );
};

const do_agregarCaja = (data, callback) => {
  const sql = `insert into caja (sucursal_idsucursal,monto_inicial,estado, fecha) 
  values 
  (
  ${escapeHelper(data.sucursal_idsucursal)},
  ${escapeHelper(data.monto_inicial)},
  '${"ABIERTA"}', 
  date(${escapeHelper(data.fecha)}))`;

  doQuery(sql, (resp) => {
    const result = resp.data;
    const _id = result.insertId;
    doQuery(
      insertEvento(
        "ABRIR CAJA",
        data.usuario_idusuario,
        data.sucursal_idsucursal,
        _id,
        "CAJA",
      ),
    );

    return callback(_id);
  });
};

const agregarCaja = (data, callback) => {
  do_agregarCaja(data, callback);
};

const obtener_caja = (idsucursal, callback) => {
  const sql = `SELECT c.*, date_format(c.fecha, '%d-%m-%Y') as 'fecha_f' FROM caja c WHERE c.sucursal_idsucursal=${idsucursal} AND c.estado='ABIERTA';`;
  doQuery(sql, (resp) => {
    const rows = resp.data;
    if (rows == null) {
      callback({ message: "error, no se encontro", status: "error" });
    } else {
      if (rows.length > 0) {
        callback({ ...rows[0], status: "OK" });
      } else {
        callback({ message: "error, no se encontro", status: "error" });
      }
    }
  });
};

const obtener_caja_id = (idcaja, callback) => {
  const sql = `SELECT c.*,  date_format(c.fecha, '%d-%m-%Y') as 'fecha_f' FROM caja c WHERE c.idcaja=${idcaja};`;
  doQuery(sql, (resp) => {
    callback(resp.data);
  });
};

const obtener_cajas_fecha = (fecha, callback) => {
  const sql = `
    SELECT 
    c.*, 
    date_format(c.fecha, '%d-%m-%Y') as 'fecha_f', 
    s.nombre as 'sucursal' ,
    sdo.total as 'saldo'
    FROM 
    caja c, 
    sucursal s,
    (
        SELECT 
            _o.caja_idcaja,
            SUM(if(_o.tipo='c',cast(_o.monto AS FLOAT), - cast(_o.monto AS FLOAT) ) ) AS 'total'
        from
        (
        SELECT 
            'c' AS 'tipo',
            cb.caja_idcaja, 
            SUM(cmp.monto) AS 'monto'
        FROM 
            cobro cb, 
            cobro_has_modo_pago cmp
        WHERE 
            cb.anulado=0 AND
            cmp.cobro_idcobro = cb.idcobro AND 
            cb.caja_idcaja IN 
            (
                SELECT _c.idcaja FROM caja _c WHERE DATE(_c.fecha)=DATE(${escapeHelper(fecha)})
            ) AND 
            cmp.modo_pago='efectivo'
        GROUP BY cb.caja_idcaja
        union
        SELECT 
                'e' AS 'tipo',
                g.caja_idcaja, 
                SUM(g.monto)  AS 'monto'
            FROM gasto g 
            WHERE 
                g.anulado=0 AND 
                g.caja_idcaja IN (SELECT _c.idcaja FROM caja _c WHERE DATE(_c.fecha)=DATE(${escapeHelper(fecha)}))
            GROUP BY g.caja_idcaja
            ) _o GROUP BY _o.caja_idcaja 
    ) sdo
    where 
    sdo.caja_idcaja = c.idcaja AND
    s.idsucursal = c.sucursal_idsucursal AND 
    DATE(c.fecha)=DATE(${escapeHelper(fecha)});`;

  doQuery(sql, (resp) => {
    const rows = resp.data || null;
    if (rows == null) {
      callback({ message: "error, no se encontro", status: "error" });
    } else {
      if (rows.length > 0) {
        callback(rows);
      } else {
        callback({ message: "error, no se encontro", status: "error" });
      }
    }
  });
};
const obtener_cajas_fecha_b = (fecha, callback) => {
  const sql = `
    SELECT
    q1.*,
    date_format(DATE(${escapeHelper(fecha)}), '%d-%m-%Y') as 'fecha_f',
    if(sdo.caja_idcaja IS NULL, 0 , sdo.total) as 'saldo'
    FROM
    (
    	SELECT 
	    if(c.idcaja IS NULL, 'SIN ABRIR', c.estado) AS 'estado',
	    if(c.idcaja IS NULL, -1, c.idcaja) AS 'idcaja',
	    s.nombre as 'sucursal'
	    FROM  
	    sucursal s
	    LEFT JOIN caja c ON s.idsucursal = c.sucursal_idsucursal AND DATE(c.fecha)=DATE(${escapeHelper(fecha)})
    )q1
    LEFT JOIN 
    (
        SELECT
            _o.caja_idcaja,
            SUM(if(_o.tipo='c',cast(_o.monto AS FLOAT), - cast(_o.monto AS FLOAT) ) ) AS 'total'
        from
        (
        SELECT
            'c' AS 'tipo',
            cb.caja_idcaja,
            SUM(cmp.monto) AS 'monto'
        FROM
            cobro cb,
            cobro_has_modo_pago cmp
        WHERE
            cb.anulado=0 AND
            cmp.cobro_idcobro = cb.idcobro AND
            cb.caja_idcaja IN
            (
                SELECT _c.idcaja FROM caja _c WHERE DATE(_c.fecha)=DATE(${escapeHelper(fecha)})
            ) AND
            cmp.modo_pago='efectivo'
        GROUP BY cb.caja_idcaja
        union
        SELECT
                'e' AS 'tipo',
                g.caja_idcaja,
                SUM(g.monto)  AS 'monto'
            FROM gasto g
            WHERE
                g.anulado=0 AND
                g.caja_idcaja IN (SELECT _c.idcaja FROM caja _c WHERE DATE(_c.fecha)=DATE(${escapeHelper(fecha)}))
            GROUP BY g.caja_idcaja
            ) _o GROUP BY _o.caja_idcaja
    ) sdo ON sdo.caja_idcaja = q1.idcaja
	 ;`;

  doQuery(sql, (resp) => {
    const rows = resp.data || null;
    if (rows == null) {
      callback({ message: "error, no se encontro", status: "error" });
    } else {
      if (rows.length > 0) {
        callback(rows);
      } else {
        callback({ message: "error, no se encontro", status: "error" });
        console.log("no hay rows");
      }
    }
  });
};

const informe_caja = (idcaja, callback) => {
  const query_coexp_version = `SELECT 
    ops.monto,
    ops.operacion,
    ops.cliente,
    ops.recibo,
    ops.detalle,
    if(ops.modo_pago = 'efectivo',ops.monto,0) AS 'efectivo',
    if(ops.modo_pago = 'tarjeta',ops.monto,0) AS 'tarjeta',
    if(ops.modo_pago = 'mutual',ops.monto,0) AS 'mutual',
    if(ops.modo_pago = 'cheque',ops.monto,0) AS 'cheque',
    if(ops.modo_pago = 'ctacte',ops.monto,0) AS 'cuotas',
    if(ops.modo_pago = 'cuota',ops.monto,0) AS 'ctacte',
    if(ops.modo_pago = 'mercadopago',ops.monto,0) AS 'mercadopago',
    if(ops.modo_pago = 'transferencia',ops.monto,0) AS 'transferencia'
    from
    (
			/*CUOTAS efvo*/
            SELECT 
            replace(format(chmp.monto,2),',','') as 'monto',
            if(chmp.modo_pago='efectivo','ctacte',chmp.modo_pago) AS 'modo_pago',
            c.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            chmp.cobro_idcobro AS 'recibo',
            'PAGO CUOTA' as 'detalle'
            FROM 
            cobro_has_modo_pago chmp,
            cobro c,
            cliente cl
            WHERE 
            c.cliente_idcliente = cl.idcliente AND 
            chmp.cobro_idcobro = c.idcobro AND
            c.caja_idcaja=${idcaja} AND 
			chmp.modo_pago = 'efectivo' AND 
            c.tipo='cuota' AND
            c.anulado = 0
        UNION /* cierre op */
            SELECT 
            replace(format(chmp.monto,2),',','') as 'monto',
            chmp.modo_pago,
            c.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            chmp.cobro_idcobro AS 'recibo',
            'CIERRE OP.' as 'detalle'
            FROM 
            cobro_has_modo_pago chmp,
            (SELECT c0.* FROM cobro c0 INNER JOIN venta v0 ON v0.idventa = c0.venta_idventa AND v0.caja_idcaja=${idcaja} WHERE c0.anulado=0) c,
            cliente cl
            WHERE 
            c.cliente_idcliente = cl.idcliente AND 
            chmp.cobro_idcobro = c.idcobro AND
            c.tipo <> 'cuota' AND 
            chmp.modo_pago <> 'ctacte' 
        UNION
            SELECT 
            replace(format(vhmp.monto_int,2),',','') as  'monto' ,
            'cuota' AS 'modo_pago',
            vhmp.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            '' AS 'recibo',
            'PAGO EN CTA. CTE.' as 'detalle'
            FROM 
            venta_has_modo_pago vhmp,
            venta v,
            caja c,
            cliente cl
            WHERE 
            c.idcaja=${idcaja} AND 
            v.sucursal_idsucursal = c.sucursal_idsucursal AND 
            v.estado='ENTREGADO' AND
            v.cliente_idcliente = cl.idcliente AND 
            vhmp.modo_pago = 'ctacte' AND 
            vhmp.venta_idventa = v.idventa AND 
            DATE(v.fecha_retiro) = DATE(c.fecha)
		UNION /*CUOTA NO EFECTIVO (MERCADOPAGO, CHEQUE, ETC)*/
			SELECT 
            replace(format(chmp.monto,2),',','') as 'monto',
            chmp.modo_pago,
            c.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            chmp.cobro_idcobro AS 'recibo',
            'PAGO CUOTA' as 'detalle'
            FROM 
            cobro_has_modo_pago chmp,
            cobro c,
            cliente cl
            WHERE 
            c.cliente_idcliente = cl.idcliente AND 
            chmp.cobro_idcobro = c.idcobro AND
            c.caja_idcaja=${idcaja} AND 
			chmp.modo_pago <> 'efectivo' AND 
            c.tipo='cuota' AND
            c.anulado = 0
    ) AS ops;`;

  const sql = `SELECT 
    ops.monto,
    ops.operacion,
    ops.cliente,
    ops.recibo,
    ops.detalle,
    if(ops.modo_pago = 'efectivo',ops.monto,0) AS 'efectivo',
    if(ops.modo_pago = 'tarjeta',ops.monto,0) AS 'tarjeta',
    if(ops.modo_pago = 'mutual',ops.monto,0) AS 'mutual',
    if(ops.modo_pago = 'cheque',ops.monto,0) AS 'cheque',
    if(ops.modo_pago = 'ctacte',ops.monto,0) AS 'cuotas',
    if(ops.modo_pago = 'cuota',ops.monto,0) AS 'ctacte',
    if(ops.modo_pago = 'mercadopago',ops.monto,0) AS 'mercadopago',
    if(ops.modo_pago = 'transferencia',ops.monto,0) AS 'transferencia'
    from
    (
			/*CUOTAS efvo*/
            SELECT 
            replace(format(chmp.monto,2),',','') as 'monto',
            if(chmp.modo_pago='efectivo','ctacte',chmp.modo_pago) AS 'modo_pago',
            c.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            chmp.cobro_idcobro AS 'recibo',
            'PAGO CUOTA' as 'detalle'
            FROM 
            cobro_has_modo_pago chmp,
            cobro c,
            cliente cl
            WHERE 
            c.cliente_idcliente = cl.idcliente AND 
            chmp.cobro_idcobro = c.idcobro AND
            c.caja_idcaja=${idcaja} AND 
			chmp.modo_pago = 'efectivo' AND 
            c.tipo='cuota' AND
            c.anulado = 0
        UNION /* cierre op */
            SELECT 
            replace(format(chmp.monto,2),',','') as 'monto',
            chmp.modo_pago,
            c.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            chmp.cobro_idcobro AS 'recibo',
            'CIERRE OP.' as 'detalle'
            FROM 
            cobro_has_modo_pago chmp,
            cobro c,
            cliente cl
            WHERE 
            c.cliente_idcliente = cl.idcliente AND 
            chmp.cobro_idcobro = c.idcobro AND
            c.caja_idcaja=${idcaja} AND 
            c.tipo <> 'cuota' AND 
            chmp.modo_pago <> 'ctacte' AND
            c.anulado = 0
        UNION
            SELECT 
            replace(format(vhmp.monto_int,2),',','') as  'monto' ,
            'cuota' AS 'modo_pago',
            vhmp.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            '' AS 'recibo',
            'PAGO EN CTA. CTE.' as 'detalle'
            FROM 
            venta_has_modo_pago vhmp,
            venta v,
            caja c,
            cliente cl
            WHERE 
            c.idcaja=${idcaja} AND 
            v.sucursal_idsucursal = c.sucursal_idsucursal AND 
            v.estado='ENTREGADO' AND
            v.cliente_idcliente = cl.idcliente AND 
            vhmp.modo_pago = 'ctacte' AND 
            vhmp.venta_idventa = v.idventa AND 
            DATE(v.fecha_retiro) = DATE(c.fecha)
		UNION /*CUOTA NO EFECTIVO (MERCADOPAGO, CHEQUE, ETC)*/
			SELECT 
            replace(format(chmp.monto,2),',','') as 'monto',
            chmp.modo_pago,
            c.venta_idventa AS 'operacion',
            CONCAT(cl.apellido,' ', cl.nombre) AS 'cliente',
            chmp.cobro_idcobro AS 'recibo',
            'PAGO CUOTA' as 'detalle'
            FROM 
            cobro_has_modo_pago chmp,
            cobro c,
            cliente cl
            WHERE 
            c.cliente_idcliente = cl.idcliente AND 
            chmp.cobro_idcobro = c.idcobro AND
            c.caja_idcaja=${idcaja} AND 
			chmp.modo_pago <> 'efectivo' AND 
            c.tipo='cuota' AND
            c.anulado = 0
    ) AS ops;`;

  const uquery = idf_optica == 3 ? query_coexp_version : sql;

  doQuery(uquery, (resp) => {
    callback(resp.data);
  });
};

const resumen_caja = (data, callback) => {
  doQuery(obtenerCajaAbierta(data.idsucursal), (resp) => {
    if (!resp) {
      return;
    }

    const _rows = resp.data;

    if (!_rows) {
      return { error: 1 };
    }

    const idcaja = _rows[0]?.idcaja;

    const query_coexp_version = `SELECT SUM(cmp.monto) AS 'monto', 'ingreso' AS 'tipo', 'Ventas + Cuotas' as 'detalle' FROM 
                                        cobro_has_modo_pago cmp 
                                        INNER JOIN ( SELECT c.* from cobro c WHERE c.caja_idcaja=${idcaja} and c.anulado=0 ) c1 
                                        ON c1.idcobro=cmp.cobro_idcobro 
                                        WHERE 
                                        cmp.modo_pago='efectivo'
                                        union
                                        SELECT SUM(g.monto) AS 'monto', 'egreso' AS 'tipo', 'Gastos' as 'detalle' FROM gasto g WHERE 
                                        g.anulado=0 and 
                                        g.caja_idcaja = ${idcaja}`;

    const query = `SELECT SUM(cmp.monto) AS 'monto', 'ingreso' AS 'tipo', 'Ventas + Cuotas' as 'detalle' FROM 
                        cobro_has_modo_pago cmp 
                        INNER JOIN ( SELECT c.* from cobro c WHERE c.caja_idcaja=${idcaja} and c.anulado=0 ) c1 
                    ON c1.idcobro=cmp.cobro_idcobro 
                    WHERE 
                    cmp.modo_pago='efectivo'
                    union
                    SELECT SUM(g.monto) AS 'monto', 'egreso' AS 'tipo', 'Gastos' as 'detalle' FROM gasto g WHERE 
                   
                    g.anulado=0 and 
                    g.caja_idcaja = ${idcaja}
                    ;`;
    const uquery = idf_optica == 3 ? query_coexp_version : query;

    doQuery(uquery, (resp) => {
      callback({
        saldos: resp.data,
        idcaja: idcaja,
        fecha: _rows[0]?.fecha,
        monto_inicial: _rows[0]?.monto_inicial,
        estado: _rows[0]?.estado,
      });
    });
  });
};

const obtener_caja_nro_v2 = async (
  { nro, idsucursal = 6, estado = "ABIERTA" },
  connection,
) => {
  const query = `select c.idcaja from caja c where c.nro=? and c.estado=?`;
  const [response] = await connection.query(query, [nro, estado, idsucursal]);
  return { idcaja: response[0].idcaja };
};

const obtener_caja_gasto = (data, callback) => {
  const query = `SELECT 
                        c.idcaja
                    FROM   
                        sucursal s, 
                        caja c 
                    WHERE  
                        c.sucursal_idsucursal=${data.idsucursal} AND 
                        s.idsucursal = c.sucursal_idsucursal AND 
                        c.estado='ABIERTA' AND 
                        (case when s.usar_fondo_fijo=1 then c.nro=2 else c.nro=1 end ) ;`;

  doQuery(query, (resp) => {
    const response = resp.data;
    if (!resp) {
      return callback({ err: 1 });
    }
    if (response.length < 1) {
      return callback({ err: 1 });
    }
    return callback(response[0].idcaja);
  });
};

const cambiar_estado_caja = ({ idcaja, estado }, callback) => {
  const query = `UPDATE caja SET estado='${estado}', control_pendiente=if('${estado}'='CERRADO',1,0) WHERE idcaja=${idcaja};`;

  doQuery(query, (resp) => {
    if (!resp) {
      return callback({ err: 1 });
    }

    return callback(resp.data);
  });
};

const modificar_caja_saldo = async ({ idcaja, monto }, connection) => {
  const q = `update caja c set c.saldo = c.saldo + ? where c.idcaja = ?`;
  return await connection.query(q, [monto, idcaja]);
};

module.exports = {
  agregarCaja,
  obtener_caja,
  cerrarCaja,
  informe_caja,
  obtener_lista_cajas_sucursal,
  obtener_caja_id,
  caja_abierta,
  caja_exists,
  resumen_caja,
  obtener_caja_gasto,
  obtener_cajas_fecha,
  cambiar_estado_caja,
  obtener_cajas_fecha_b,
  obtener_caja_nro_v2,
  doCerrarCaja,
  modificar_caja_saldo,
};
