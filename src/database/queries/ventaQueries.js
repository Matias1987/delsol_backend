const { cobro_inmediato } = require("../../lib/global");
const { parse_date_for_mysql } = require("../../lib/helpers");

const parse_venta_data = (body) => ({
  cliente_idcliente: body?.fkcliente,
  sucursal_idsucursal: body?.fksucursal,
  medico_idmedico: body?.fkmedico || null,
  caja_idcaja: body?.fkcaja || null,
  usuario_idusuario: body?.fkusuario,
  monto_total: body?.total,
  descuento: body?.descuento,
  fecha_retiro: parse_date_for_mysql(body.fechaRetiro), //<--missing in db
  comentarios: body?.comentarios || "", //<--missing in db
  subtotal: body?.subtotal,
  fk_destinatario: body?.fkdestinatario || null,
  fk_os: body?.fkos,
  tipo: body?.tipo,
  horaRetiro: body?.horaRetiro,
  json_items: body?.json_items,
  uid: body?.uid || "",
  estado: cobro_inmediato
    ? body?.entrega
      ? "ENTREGADO"
      : "PENDIENTE"
    : "INGRESADO",
  descuento_mutual: body?.descuentoMutual || "0",
});

const update_venta_query = (r, idventa) => `
	update venta v set
	v.cliente_idcliente=${r.cliente_idcliente}, 
	v.sucursal_idsucursal=${r.sucursal_idsucursal}, 
	v.caja_idcaja=${r.caja_idcaja}, 
	v.usuario_idusuario=${r.usuario_idusuario}, 
	v.medico_idmedico=${r.medico_idmedico}, 
	v.monto_total='${r.monto_total}', 
	v.descuento='${r.descuento}', 
	v.subtotal='${r.subtotal}', 
	v.comentarios='${r.comentarios}', 
	v.fecha_retiro='${r.fecha_retiro}',
	v.fk_destinatario=${r.fk_destinatario},
	v.fk_os=${r.fk_os},
	v.tipo='${r.tipo}',
	v.debe='${r.monto_total}',
	v.saldo='${r.monto_total}',
	v.hora_retiro='${r.horaRetiro}',
	v.json_items='${r.json_items}',
	v.uid='${r.uid}',
	v.estado='${r.estado}'
	where v.idventa=${idventa};`;
const venta_insert_query = (data, idcaja = 0) => ` 
INSERT INTO venta 
(
	cliente_idcliente, 
	sucursal_idsucursal, 
	caja_idcaja, 
	usuario_idusuario, 
	medico_idmedico, 
	monto_total, 
	descuento, 
	subtotal, 
	comentarios, 
	fecha_retiro,
	fk_destinatario,
	fk_os,
	tipo,
	debe,
	saldo,
	hora_retiro,
	json_items,
	uid,
	estado,
  descuento_mutual
) 
VALUES (
	'${data.cliente_idcliente}', 
	'${data.sucursal_idsucursal}', 
	${idcaja == 0 ? data.caja_idcaja : idcaja}, 
	${data.usuario_idusuario}, 
	${data.medico_idmedico}, 
	'${data.monto_total}', 
	'${data.descuento}', 
	'${data.subtotal}', 
	'${data.comentarios}', 
	'${data.fecha_retiro}',
	${data.fk_destinatario},
	${data.fk_os},
	${data.tipo},
	${data.monto_total},
	${data.monto_total},
	'${data.horaRetiro}',
	'${data.json_items}',
	'${data.uid}',
	'${data.estado}',
	'${data.descuento_mutual ?? "0"}'
);
`;
const venta_insert_query_v2 = ` 
INSERT INTO venta 
(
	cliente_idcliente, 
	sucursal_idsucursal, 
	caja_idcaja, 
	usuario_idusuario, 
	medico_idmedico, 
	monto_total, 
	descuento, 
	subtotal, 
	comentarios, 
	fecha_retiro,
	fk_destinatario,
	fk_os,
	tipo,
	debe,
	saldo,
	hora_retiro,
	json_items,
	uid,
	estado,
  descuento_mutual
) 
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
`;
const query_mp = `INSERT INTO venta_has_modo_pago 
					(
					venta_idventa, 
					modo_pago_idmodo_pago, 
					banco_idbanco, 
					mutual_idmutual,
					monto, 
					monto_int, 
					cant_cuotas, 
					monto_cuota,
					fk_tarjeta,
					modo_pago,
					tarjeta_nro,
					fk_banco_transferencia
					) VALUES `;

const query_items = `INSERT INTO venta_has_stock 
					(
						venta_idventa, 
						stock_sucursal_idsucursal, 
						stock_codigo_idcodigo, 
						cantidad, 
						tipo,
						precio,
						total,
						esf, 
						cil, 
						eje,
						orden,
						descontable,
						curva_base,
						diametro
					) 
					VALUES `;

/*const get_mp = (data, idventa) => {
	var _items_mp = [];
	if(data?.mp?.efectivo_monto!==0){
		_items_mp.push([idventa,'1',null,null,data.mp.efectivo_monto,0,0,0])
	}
	if(data?.mp?.tarjeta_monto!==0){
		_items_mp.push([idventa,'1',null,null,data.mp.tarjeta_monto,0,0,0])
	}
	if(data?.mp?.ctacte_monto!==0){
		_items_mp.push([idventa,'1',null,null,data.mp.ctacte_monto,0,0,0])
	}
	if(data?.mp?.cheque_monto!==0){
		_items_mp.push([idventa,'1',null,null,data.mp.cheque_monto,0,0,0])
	}
	if(data?.mp?.mutual_monto!==0){
		_items_mp.push([idventa,'1',null,null,data.mp.mutual_monto,0,0,0])
	}
	return _items_mp;
	
}*/

const get_mp = (data, idventa) => {
  var _items_mp = [];
  if (data.mp != null) {
    if (data?.mp?.efectivo_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "1",
        banco_idbanco: null,
        mutual_idmutual: null,
        monto: data.mp.efectivo_monto,
        monto_int: 0,
        cant_cuotas: 0,
        monto_cuota: 0,
        fk_tarjeta: null,
        modo_pago: "efectivo",
        tarjeta_nro: null,
        fk_banco_transferencia: null,
      });
    }
    if (data?.mp?.tarjeta_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "2",
        banco_idbanco: null,
        mutual_idmutual: null,
        monto: data.mp.tarjeta_monto,
        monto_int: 0,
        cant_cuotas:
          typeof data.mp.tarjeta_tarjeta === "undefined"
            ? 0
            : data.mp.tarjeta_tarjeta,
        monto_cuota: 0,
        fk_tarjeta: data.mp.fk_tarjeta,
        modo_pago: "tarjeta",
        tarjeta_nro:
          typeof data.mp.tarjeta_nro === "undefined" ? 0 : data.mp.tarjeta_nro,
        fk_banco_transferencia: null,
      });
    }
    if (data?.mp?.ctacte_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "3",
        banco_idbanco: null,
        mutual_idmutual: null,
        monto: data.mp.ctacte_monto,
        monto_int:
          parseFloat(data.mp.ctacte_cuotas) *
          parseFloat(data.mp.ctacte_monto_cuotas),
        cant_cuotas: data.mp.ctacte_cuotas,
        monto_cuota: data.mp.ctacte_monto_cuotas,
        fk_tarjeta: null,
        modo_pago: "ctacte",
        tarjeta_nro: null,
        fk_banco_transferencia: null,
      });
    }
    if (data?.mp?.cheque_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "4",
        banco_idbanco: data.mp.fk_banco,
        mutual_idmutual: null,
        monto: data.mp.cheque_monto,
        monto_int: 0,
        cant_cuotas: 0,
        monto_cuota: 0,
        fk_tarjeta: null,
        modo_pago: "cheque",
        tarjeta_nro: null,
        fk_banco_transferencia: null,
      });
    }
    if (data?.mp?.mutual_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "5",
        banco_idbanco: null,
        mutual_idmutual: data.mp.fk_mutual,
        monto: data.mp.mutual_monto,
        monto_int: 0,
        cant_cuotas: 0,
        monto_cuota: 0,
        fk_tarjeta: null,
        modo_pago: "mutual",
        tarjeta_nro: null,
        fk_banco_transferencia: null,
      });
    }
    if (data?.mp?.mercadopago_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "6",
        banco_idbanco: null,
        mutual_idmutual: null,
        monto: data.mp.mercadopago_monto,
        monto_int: 0,
        cant_cuotas: 0,
        monto_cuota: 0,
        fk_tarjeta: null,
        modo_pago: "mercadopago",
        tarjeta_nro: null,
        fk_banco_transferencia: null,
      });
    }
    if (data?.mp?.transferencia_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "7",
        banco_idbanco: data.mp.fk_banco_transferencia,
        mutual_idmutual: null,
        monto: data.mp.transferencia_monto,
        monto_int: 0,
        cant_cuotas: 0,
        monto_cuota: 0,
        fk_tarjeta: null,
        modo_pago: "transferencia",
        tarjeta_nro: null,
        fk_banco_transferencia: data.mp.fk_banco_transferencia,
      });
    }
    if (data?.mp?.tarjeta1_monto !== 0) {
      _items_mp.push({
        venta_idventa: idventa,
        modo_pago_idmodo_pago: "2",
        banco_idbanco: null,
        mutual_idmutual: null,
        monto: data.mp.tarjeta1_monto,
        monto_int: 0,
        cant_cuotas:
          typeof data.mp.tarjeta1_tarjeta === "undefined"
            ? 0
            : data.mp.tarjeta1_tarjeta,
        monto_cuota: 0,
        fk_tarjeta: data.mp.fk_tarjeta1,
        modo_pago: "tarjeta1",
        tarjeta_nro:
          typeof data.mp.tarjeta1_nro === "undefined"
            ? 0
            : data.mp.tarjeta1_nro,
        fk_banco_transferencia: null,
      });
    }
  }

  return _items_mp;
};

const queryDetalleVenta = (id) => {
  return `SELECT v.*,
	c.dni AS 'cliente_dni',
	CONCAT(c.apellido,', ', c.nombre) AS 'cliente_nombre',
	if(m.idmedico is NULL , '', m.nombre) AS 'medico',
	s.nombre AS 'sucursal_nombre',
	u.nombre AS 'usuario_nombre',
	date_format(v.fecha, '%d-%m-%Y') as 'fecha_formated',
	date_format(v.fecha_retiro, '%d-%m-%Y') as 'fecha_entrega_formated',
	date_format(v.fecha, '%H:%i') as 'hora',
	if(mut.idmutual IS NULL, '', mut.nombre) AS 'obra_social'
FROM
	
	cliente c,
	sucursal s,
	usuario u,
	venta v 
	LEFT JOIN 
	medico m ON m.idmedico = v.medico_idmedico
	LEFT JOIN 
	mutual mut ON mut.idmutual = v.fk_os
	WHERE
	c.idcliente = v.cliente_idcliente and
	s.idsucursal = v.sucursal_idsucursal and
	u.idusuario = v.usuario_idusuario and 
	v.idventa = ${id};`;
};

const queryListaVentasTotal = () => {
  return `SELECT v.*,
	cl.dni AS 'cliente_dni',  
	CONCAT(cl.apellido,', ', cl.nombre) AS 'cliente_nombre',
	m.nombre AS 'medico_nombre',
	s.nombre AS 'sucursal_nombre',
	u.nombre AS 'usuario_nombre'
 FROM 
	venta v , 
	cliente c,
	medico m,
	sucursal s,
	usuario u
	WHERE 
	c.idcliente = v.cliente_idcliente and 
	m.idmedico = v.medico_idmedico and
	s.idsucursal = v.sucursal_idsucursal and
	u.idusuario = v.vendedor_idvendedor;`;
};

const queryListaVentasSucursal = (idSucursal) => {
  return `SELECT v.*,
	cl.dni AS 'cliente_dni',  
	CONCAT(cl.apellido,', ', cl.nombre) AS 'cliente_nombre',
	m.nombre AS 'medico_nombre',
	s.nombre AS 'sucursal_nombre',
	u.nombre AS 'usuario_nombre'
 FROM 
	venta v , 
	cliente c,
	medico m,
	sucursal s,
	usuario u
	WHERE 
	c.idcliente = v.cliente_idcliente and 
	m.idmedico = v.medico_idmedico and
	s.idsucursal = v.sucursal_idsucursal and
	u.idusuario = v.vendedor_idvendedor and
    s.idsucursal = ${idSucursal};`;
};

const queryListaVentasSucursalEstadoV2 = (
  idsucursal = "",
  estado = "",
  tipo = "",
  medico_idmedico = "",
  fk_destinatario = "",
  cliente_idcliente = "",
  id = "",
  en_laboratorio = "",
  fecha = "",
  idusuario = "",
  estado_taller = "",
  evitar_ingresados = 0,
  evitar_anulados = 0,
  estado_trabajo = "",
  limit = -1,
) => {
  const values = [];
  let query = `SELECT 
	v.idventa, 
	CONCAT(c.apellido,', ',c.nombre) AS 'cliente',
	u.nombre AS 'vendedor',
	v.estado,
	v.tipo,
	v.monto_total as 'monto',
	date_format(v.fecha, '%d-%m-%y') AS 'fecha',
	DATE_FORMAT(v.fecha_retiro, '%d-m%-%y') AS 'fecha_retiro',
	v.sucursal_idsucursal,
	v.cliente_idcliente,
	v.en_laboratorio,
	s.nombre as 'sucursal',
	if(v.en_laboratorio=1, if(v.estado_taller='LAB', 'LABORATORIO', v.estado_taller) , 'SUCURSAL') as 'estado_taller',
	if(tt.idventa is NULL,-1 , tt.idtrabajo) as 'idtrabajo',
    if(tt.idventa is NULL, '' , tt.tipo_trabajo) as 'tipo_trabajo',
    if(tt.idventa is NULL, '' , if(tt.estado='LAB', 'LABORATORIO', tt.estado)) as 'estado_trabajo'
	FROM 
	venta v LEFT JOIN trabajo tt ON tt.idventa = v.idventa and (1=? or tt.estado=?), 
	cliente c, 
	usuario u, 
	sucursal s,
    caja ca 
	WHERE 
	v.caja_idcaja = ca.idcaja AND 
	s.idsucursal = v.sucursal_idsucursal AND 
	v.cliente_idcliente = c.idcliente AND
	v.usuario_idusuario = u.idusuario `;

  if (estado_trabajo && estado_trabajo != "") {
    values.push(0, estado_trabajo);
  } else {
    values.push(1, null);
  }

  if (evitar_anulados && +evitar_anulados === 1) {
    query += ` AND v.estado<>'ANULADO'`;
  }

  if (evitar_ingresados && +evitar_ingresados === 1) {
    query += ` AND v.estado<>'INGRESADO'`;
  }

  if (idsucursal && +evitar_ingresados === 1) {
    query += ` AND v.sucursal_idsucursal=? `;
    values.push(idsucursal);
  }

  if (estado && estado != "") {
    query += ` AND v.estado= ? `;
    values.push(estado);
  }

  if (tipo && tipo != "") {
    query += ` AND v.tipo= ? `;
    values.push(tipo);
  }

  if (cliente_idcliente && cliente_idcliente != "") {
    query += ` AND (v.cliente_idcliente= ? OR v.fk_destinatario = ? )`;
    values.push(cliente_idcliente);
    values.push(cliente_idcliente);
  }

  if (medico_idmedico && medico_idmedico != "") {
    query += ` AND v.medico_idmedico= ? `;
    values.push(medico_idmedico);
  }

  if (id && id != "") {
    query += ` AND v.idventa= ? `;
    values.push(id);
  }

  if (en_laboratorio && en_laboratorio != "") {
    query += ` AND v.en_laboratorio= ? `;
    values.push(en_laboratorio);
  }

  if (fecha && fecha != "") {
    query += ` AND date(ca.fecha) =  date(?) `;
    values.push(fecha);
  }

  if (idusuario && idusuario != "") {
    query += ` AND v.usuario_idusuario= ? `;
    values.push(idusuario);
  }

  if (estado_taller && estado_taller != "") {
    query += ` AND v.estado_taller= ? `;
    values.push(estado_taller);
  }

  if (+limit != -1) {
    query += ` ORDER by v.idventa desc limit 300; `;
  } else {
    query += ` ORDER by v.idventa desc; `;
  }

  return {query, values};
};

const queryListaVentasSucursalEstado = (
        idsucursal="",
        estado="",
        tipo="",
        medico_idmedico="",
        fk_destinatario="",
        cliente_idcliente="",
        id="",
        en_laboratorio="",
        fecha="",
        idusuario="",
        estado_taller="",
        evitar_ingresados=0,
        evitar_anulados=0,
        estado_trabajo='',
        limit=-1
        ) => (
        `SELECT
        v.idventa,
        CONCAT(c.apellido,', ',c.nombre) AS 'cliente',
        u.nombre AS 'vendedor',
        v.estado,
        v.tipo,
        v.monto_total as 'monto',
        date_format(v.fecha, '%d-%m-%y') AS 'fecha',
        DATE_FORMAT(v.fecha_retiro, '%d-m%-%y') AS 'fecha_retiro',
        v.sucursal_idsucursal,
        v.cliente_idcliente,
        v.en_laboratorio,
        s.nombre as 'sucursal',
        if(v.en_laboratorio=1, if(v.estado_taller='LAB', 'LABORATORIO', v.estado_taller) , 'SUCURSAL') as 'estado_taller',
        if(tt.idventa is NULL,-1 , tt.idtrabajo) as 'idtrabajo',
    if(tt.idventa is NULL, '' , tt.tipo_trabajo) as 'tipo_trabajo',
    if(tt.idventa is NULL, '' , if(tt.estado='LAB', 'LABORATORIO', tt.estado)) as 'estado_trabajo'
        FROM
        venta v LEFT JOIN trabajo tt ON tt.idventa = v.idventa and (case when '${estado_trabajo}'='' then true else tt.estado='${estado_trabajo}' end),
        cliente c,
        usuario u,
        sucursal s,
    caja ca
WHERE
        v.caja_idcaja = ca.idcaja AND
        s.idsucursal = v.sucursal_idsucursal AND
        v.cliente_idcliente = c.idcliente AND
        v.usuario_idusuario = u.idusuario AND
        (case when '${evitar_anulados}'='1' then v.estado<>'ANULADO' else true end) AND
        (case when '${evitar_ingresados}'='1' then v.estado<>'INGRESADO' else true end) AND
        (case when '${idsucursal}'<>'' then v.sucursal_idsucursal = '${idsucursal}' else true end) AND
        (case when '${estado}'<>'' then v.estado = '${estado}' ELSE TRUE END) AND
        (case when '${tipo}'<>'' then v.tipo = '${tipo}' ELSE TRUE END) AND
        (case when '${cliente_idcliente}'<>'' then (v.cliente_idcliente = '${cliente_idcliente}' or v.fk_destinatario = '${cliente_idcliente}') ELSE TRUE END) AND
        (case when '${medico_idmedico}'<>'' then v.medico_idmedico = '${medico_idmedico}' ELSE TRUE END) AND
        (case when '${id}'<>'' then v.idventa = '${id}' ELSE TRUE END) AND
        (case when '${en_laboratorio}'<>'' then v.en_laboratorio='${en_laboratorio}'  ELSE TRUE END) AND
        (case when '${fecha}' <> '' then date(ca.fecha) =  date('${fecha=='' ? '1970-1-1' : fecha}') else true end) AND
        (case when '${idusuario}'<> '' then v.usuario_idusuario = '${idusuario}' else true end) AND
        (case when '${estado_taller}'<>'' && v.tipo<>7 then v.estado_taller = '${estado_taller}' else true end)
        ORDER by v.idventa desc ${limit!=-1 ? 'limit 300' : ''};
        `
)


const queryListaVentaStock = (ventaId, trabajoId) => {
  return `SELECT 
	vhs.tipo, 
	vhs.esf, 
	vhs.cil, 
	vhs.eje, 
	vhs.precio, 
	vhs.cantidad,
	vhs.total,
	c.codigo, 
	vhs.curva_base,
	vhs.diametro,
	c.descripcion,
	vhs.stock_codigo_idcodigo,
	vhs.idventaitem
	FROM venta_has_stock vhs, codigo c WHERE 
	c.idcodigo = vhs.stock_codigo_idcodigo AND 
	(case when '-1'<>'${trabajoId}' then vhs.id_trabajo=${trabajoId} else true end) AND
	vhs.venta_idventa=${ventaId} order by vhs.orden;
    ;`;
};

const queryListaVentaModoPago = (ventaId) => {
  return `SELECT 
    vhmp.monto, 
    vhmp.monto_int,
    vhmp.cant_cuotas, 
    vhmp.monto_cuota,
    mp.nombre
    FROM venta_has_modo_pago vhmp, modo_pago mp WHERE  
    mp.idmodo_pago = vhmp.modo_pago_idmodo_pago and
    vhmp.venta_idventa=${ventaId};`;
};

const queryCobro = (data) => `to do`;

const queryVentasMesVendedor = ({
  mes,
  anio,
  idvendedor,
  idsucursal,
}) => `SELECT v.*, CONCAT(c.apellido,' ', c.nombre) AS 'cliente', c.dni, date_format(v.fecha_retiro, '%d-%m-%Y') AS 'fecha_retiro' FROM 
    venta v INNER JOIN 
    cliente c ON v.cliente_idcliente = c.idcliente
    WHERE 
    month(v.fecha_retiro) = ${mes} AND 
    YEAR(v.fecha_retiro) = ${anio} AND 
    v.usuario_idusuario = ${idvendedor} AND 
    v.estado='ENTREGADO' AND 
    (case when '${idsucursal}'<>'-1' then v.sucursal_idsucursal=${idsucursal} ELSE TRUE END)`;

const queryDescontarStockVenta = ({idventa, usuario_idusuario, idsucursal}) => `update stock s,
    (
            SELECT 
                vhs.stock_codigo_idcodigo AS 'idcodigo', 
                sum(vhs.cantidad) AS 'cantidad' 
            FROM venta_has_stock vhs 
                  WHERE vhs.venta_idventa= ${idventa} 
                  AND vhs.descontable=1
                  GROUP BY vhs.stock_codigo_idcodigo
    ) AS vs
    SET s.cantidad = s.cantidad - vs.cantidad, s.modified_by=${usuario_idusuario}
    where
    vs.idcodigo = s.codigo_idcodigo AND 
    s.sucursal_idsucursal=${idsucursal}
    ;`;

const queryRestaurarStockVenta = (
  data,
  id_sucursal,
  id_usuario = -1,
) => `update stock s,
        (
                SELECT 
                    vhs.stock_codigo_idcodigo AS 'idcodigo', 
                    sum(vhs.cantidad) AS 'cantidad' 
                FROM venta_has_stock vhs 
                      WHERE vhs.venta_idventa= ${data.idventa} 
                      AND vhs.descontable=1
                      GROUP BY vhs.stock_codigo_idcodigo
        ) AS vs
        SET s.cantidad = s.cantidad + vs.cantidad, s.modified_by=${id_usuario}
        where
        vs.idcodigo = s.codigo_idcodigo AND 
        s.sucursal_idsucursal=${id_sucursal}`;

module.exports = {
  update_venta_query,
  queryDetalleVenta,
  queryListaVentaStock,
  queryListaVentaModoPago,
  queryListaVentasTotal,
  queryListaVentasSucursal,
  //queryAgregarVenta,
  venta_insert_query,
  get_mp,
  parse_venta_data,
  queryListaVentasSucursalEstadoV2,
  query_items,
  query_mp,
  queryCobro,
  queryVentasMesVendedor,
  queryDescontarStockVenta,
  queryRestaurarStockVenta,
  venta_insert_query_v2,
  queryListaVentasSucursalEstado,
};
