const mysql_connection = require("../lib/mysql_connection");
const { doQuery, doTransaction } = require("./helpers/queriesHelper");
const { registrarMovimientos } = require("./MovimientoStock");

const verificar_cantidades_productos = (
  { data, ignore_cristales },
  callback,
) => {
  // console.log(JSON.stringify(data));
  const doPush = (idx, obj, _arr) =>
    !obj.hasOwnProperty(idx)
      ? _arr
      : obj[idx] == null
        ? _arr
        : obj[idx].codigo == null || +obj[idx].idcodigo < 0
          ? _arr
          : [..._arr, obj[idx]];
  const productos = data.productos;

  var arr = [];
  switch (+data.tipo) {
    case 1: //DIRECTA
      console.log("venta directa... adding");
      productos.forEach((p) => {
        arr.push(p);
      });
      break;
    case 2: //REC STOCK
      if (!ignore_cristales) {
        arr = doPush("lejos_od", productos, arr);
        arr = doPush("lejos_oi", productos, arr);
        arr = doPush("cerca_od", productos, arr);
        arr = doPush("cerca_oi", productos, arr);
      }
      arr = doPush("lejos_armazon", productos, arr);
      arr = doPush("cerca_armazon", productos, arr);
      arr = doPush("lejos_tratamiento", productos, arr);
      arr = doPush("cerca_tratamiento", productos, arr);
      break;
    case 3: //LC STOCK
      arr = doPush("od", productos, arr);
      arr = doPush("oi", productos, arr);
      arr = doPush("insumo", productos, arr);
      break;
    case 4: //MONOF LAB
      arr = doPush("lejos_armazon", productos, arr);
      arr = doPush("cerca_armazon", productos, arr);
      arr = doPush("lejos_tratamiento", productos, arr);
      arr = doPush("cerca_tratamiento", productos, arr);
      break;
    case 5: //MULTIF
      arr = doPush("od", productos, arr);
      arr = doPush("oi", productos, arr);
      arr = doPush("tratamiento", productos, arr);
      arr = doPush("armazon", productos, arr);
      break;
    case 6: //LCLAB
      arr = doPush("insumo", productos, arr);
      break;
  }

  var codigos = [];
  arr.forEach((r) => {
    const temp = codigos.find((c) => c.idcodigo == r.idcodigo);
    if (typeof temp !== "undefined") {
      codigos = codigos.map((t) => ({
        ...t,
        cantidad:
          t.idcodigo == r.idcodigo ? t.cantidad + r.cantidad : t.cantidad,
      }));
    } else {
      codigos.push({
        idcodigo: r.idcodigo,
        cantidad: r.cantidad,
        cantidad_serv: -1,
      });
    }
  });
  console.log("###################VALIDAR CANTIDAD################");
  console.log(JSON.stringify(productos));
  console.log(JSON.stringify(arr));
  console.log("###########################################");
  var ids = "";

  codigos.forEach((c) => {
    ids += (ids.length > 0 ? "," : "") + `${c.idcodigo}`;
  });

  var query = `SELECT 
  s.codigo_idcodigo AS 'idcodigo', 
  s.cantidad, 
  c.codigo 
  FROM 
  stock s, 
  codigo c 
  WHERE 
  c.idcodigo = s.codigo_idcodigo and 
  s.sucursal_idsucursal = ${data.fksucursal} AND 
  s.codigo_idcodigo IN (${ids})`;

  if (ids.length < 1) {
    query = `select true; `;
  }

  console.log(query);

  doQuery(query, (resp) => {
    const rows = resp.data;
    /**
     * check if there are codes with less than the required quantity!
     */
    var error = 0;

    var c = null;

    console.log(JSON.stringify(rows));

    if (rows) {
      rows.forEach((r) => {
        for (let i = 0; i < codigos.length; i++) {
          if (codigos[i].idcodigo == r.idcodigo) {
            codigos[i].cantidad_serv = r.cantidad;
            codigos[i].codigo = r.codigo;
          }
        }
      });
      console.log("--->checking quantities.......");
      console.log(JSON.stringify(codigos));
      for (let i = 0; i < codigos.length; i++) {
        if (codigos[i].cantidad > codigos[i].cantidad_serv) {
          c = codigos[i];
          error = 1;
          break;
        }
      }
    }
    console.log(JSON.stringify({ error: error, ref: c }));
    callback({ error: error, ref: c });
  });
};

const incrementar_cantidad = (data, callback) => {
  const queries = [];

  var codigos = "";
  data.codigos.forEach((c) => {
    codigos += `${(codigos.length > 0 ? "," : "") + c}`;
  });
  const connection = mysql_connection.getConnection();

  if (data.cantidad > -1) {
    queries.push(`UPDATE stock s 
        SET s.cantidad = ${data.incrementarCantidad ? "s.cantidad + " : ""} ${
          data.cantidad
        } 
        WHERE s.sucursal_idsucursal=${
          data.idsucursal
        } AND s.codigo_idcodigo  in (${codigos});`);
  }

  //if idfactura exists..
  if (data.fkfactura && data.fkfactura != -1) {
    queries.push(`INSERT INTO codigo_factura (
            stock_codigo_idcodigo,
            factura_idfactura,
            cantidad,
            costo)(
                    SELECT c.idcodigo, '${data.fkfactura}', '${
                      data.cantidad
                    }', '${data.costo < 0 ? 0 : data.costo}' 
                    FROM codigo c WHERE c.idcodigo IN (${codigos}));`);
  }
  //update costo
  if (data.costo > 0) {
    queries.push(
      `UPDATE codigo c SET c.costo = ${data.costo} WHERE c.idcodigo in (${codigos});`,
    );
  }

  const _doQueries = () => {
    if (queries.length < 1) {
      connection.end();
      callback({ msg: "ok" });
      return;
    }
    connection.query(queries.pop(), (err, resp) => {
      _doQueries();
    });
  };

  connection.connect();
  _doQueries();
};

/* FOR SEARCH PURPOSES, the client sends a code as a parameter for search and
    the server returns a list of stocks rows
*/
const search_stock = (search_value, idsucursal, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();

  const _sql = `SELECT 
                        c.idcodigo,
                        c.codigo AS 'codigo',
                        c.modo_precio,
                        CONCAT(
                            f.nombre_corto,' / ',sf.nombre_corto, ' / ',
                            g.nombre_corto,' / ',sg.nombre_corto, ' / '
                        ) AS 'ruta',
                        s.cantidad
                    FROM 
                    familia f, subfamilia sf, grupo g, subgrupo sg,
                    codigo c, stock s WHERE
                    s.sucursal_idsucursal = ${idsucursal} AND
                    s.codigo_idcodigo = c.idcodigo AND
                    c.subgrupo_idsubgrupo = sg.idsubgrupo AND
                    sg.grupo_idgrupo = g.idgrupo AND
                    g.subfamilia_idsubfamilia = sf.idsubfamilia AND
                    sf.familia_idfamilia = f.idfamilia AND
                    c.codigo LIKE '%${search_value}%';`;

  connection.query(_sql, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const search_stock_envio = (
  _search_value,
  idsucursal_origen,
  idsucursal_destino,
  idcodigo,
  categoria,
  idcat,
  callback,
) => {
  const search_value = decodeURIComponent(_search_value);
  const connection = mysql_connection.getConnection();
  connection.connect();

  /**
   * se debe pasar el metodo a POST en el cliente, se debe incluir array de ids de familias
   * para limitar la respuesta del servidor
   */
  const _sql = `SELECT 
                    c.idcodigo,
                    c.codigo AS 'codigo',
                    CONCAT(
                        f.nombre_corto,' / ',sf.nombre_corto, ' / ',
                        g.nombre_corto,' / ',sg.nombre_corto, ' / '
                    ) AS 'ruta',
                    s.cantidad,
                    if(s2.cantidad IS NULL, 0 , s2.cantidad) AS 'cantidad_sucursal'
                FROM 
                familia f, subfamilia sf, grupo g, subgrupo sg,
                codigo c, 
                stock s 
                LEFT JOIN (SELECT _s.cantidad, _s.codigo_idcodigo FROM stock _s WHERE _s.sucursal_idsucursal = ${idsucursal_destino}) 
                as s2 ON s2.codigo_idcodigo = s.codigo_idcodigo
                WHERE
                
                s.sucursal_idsucursal = ${idsucursal_origen} AND
                s.codigo_idcodigo = c.idcodigo AND
                c.subgrupo_idsubgrupo = sg.idsubgrupo AND
                sg.grupo_idgrupo = g.idgrupo AND
                g.subfamilia_idsubfamilia = sf.idsubfamilia AND
                sf.familia_idfamilia = f.idfamilia AND
                (case when '${search_value}' <> '-1' then c.codigo LIKE '%${search_value}%' else true end) AND
                (case when '${idcodigo}' <> '0' then c.idcodigo = ${idcodigo} else true end) AND
                (case when '${categoria}' = 'familia' then sf.familia_idfamilia=${idcat} else true end) and 
                (case when '${categoria}' = 'subfamilia' then sf.idsubfamilia=${idcat} else true end) and 
                (case when '${categoria}' = 'grupo' then g.idgrupo = ${idcat} else true end) and 
                (case when '${categoria}' = 'subgrupo' then sg.idsubgrupo = ${idcat} else true end)
                limit 1000;`;
  //console.log(_sql)
  connection.query(_sql, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const obtener_detalle_stock_sucursal = (idsucursal, idcodigo, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();

  const sql = `SELECT 
                c.idcodigo,
                c.codigo AS 'codigo',
                CONCAT(
                    f.nombre_corto,' / ',sf.nombre_corto, ' / ',
                    g.nombre_corto,' / ',sg.nombre_corto, ' / '
                ) AS 'ruta',
                s.cantidad,
                c.costo,
                if(c.modo_precio=0, (ROUND((c.costo * sg.multiplicador)/100)*100),if(c.modo_precio = 1,sg.precio_defecto,c.precio)) AS 'precio',
                sg.precio_defecto_mayorista
            FROM 
            familia f, subfamilia sf, grupo g, subgrupo sg,
            codigo c, stock s WHERE
            s.sucursal_idsucursal = ${idsucursal} AND
            s.codigo_idcodigo = ${idcodigo} AND 
            s.codigo_idcodigo = c.idcodigo AND
            c.subgrupo_idsubgrupo = sg.idsubgrupo AND
            sg.grupo_idgrupo = g.idgrupo AND
            g.subfamilia_idsubfamilia = sf.idsubfamilia AND
            sf.familia_idfamilia = f.idfamilia;`;

  connection.query(sql, (err, rows) => {
    callback(rows);
  });

  connection.end();
};

const obtener_detalle_stock_sucursal_v2 = (idsucursal, idcodigo, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();

  const sql = `SELECT 
                CONCAT(f.nombre_corto, '/ ' , sf.nombre_corto, '/ ', g.nombre_corto, '/ ', sg.nombre_corto, '/ ') AS 'ruta',
                c.codigo, c.costo, s.cantidad, c.descripcion, c.idcodigo,c.genero, c.edad,
                if(c.modo_precio=0, (ROUND((c.costo * sg.multiplicador)/100)*100),if(c.modo_precio = 1,sg.precio_defecto,c.precio)) AS 'precio',
                sg.multiplicador,
                c.modo_precio,
                sg.idsubgrupo,
                sg.precio_defecto_mayorista
                FROM 
                stock s, codigo c,
                grupo g, subgrupo sg, familia f, subfamilia sf 
                WHERE
                c.subgrupo_idsubgrupo = sg.idsubgrupo AND
                sg.grupo_idgrupo = g.idgrupo AND
                g.subfamilia_idsubfamilia = sf.idsubfamilia AND 
                sf.familia_idfamilia = f.idfamilia AND 
                s.codigo_idcodigo = c.idcodigo AND 
                s.sucursal_idsucursal = ${idsucursal} AND
                c.idcodigo = ${idcodigo};`;

  connection.query(sql, (err, rows) => {
    callback(rows);
  });

  connection.end();
};

//FALTA AGREGAR FILTRO POR SUCURSAL
const obtener_stock_por_subgrupo = (idsubgrupo, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  const sql = `SELECT 
                c.codigo AS 'codigo',
                s.cantidad,
                CONCAT(
                    f.nombre_corto,' / ',sf.nombre_corto, ' / ',
                    g.nombre_corto,' / ',sg.nombre_corto, ' / '
                ) AS 'ruta'
                FROM stock s, codigo c, subgrupo sg, grupo g, subfamilia sf, familia f WHERE
                s.codigo_idcodigo = c.idcodigo AND
                c.subgrupo_idsubgrupo = sg.idsubgrupo AND
                sg.grupo_idgrupo = g.idgrupo AND
                g.subfamilia_idsubfamilia = sf.idsubfamilia AND
                sf.familia_idfamilia = f.idfamilia AND 
                sg.idsubgrupo = ${idsubgrupo};`;
  connection.query(sql, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const obtener_stock = (idsucursal, callback) => {
  /*
    esta lista es generica, ie, incluye a todas sucursales
    */
  const connection = mysql_connection.getConnection();
  connection.connect();
  const sql = `SELECT 
    c.idcodigo,
    c.codigo AS 'codigo',
    s.cantidad AS 'cantidad',
    CONCAT(
        f.nombre_corto,' / ',sf.nombre_corto, ' / ',
        g.nombre_corto,' / ',sg.nombre_corto, ' / '
    ) AS 'ruta'
    FROM stock s, codigo c, subgrupo sg, grupo g, subfamilia sf, familia f WHERE
    s.codigo_idcodigo = c.idcodigo AND
    c.subgrupo_idsubgrupo = sg.idsubgrupo AND
    sg.grupo_idgrupo = g.idgrupo AND
    g.subfamilia_idsubfamilia = sf.idsubfamilia AND
    sf.familia_idfamilia = f.idfamilia AND
    s.sucursal_idsucursal = ${idsucursal}
    LIMIT 100;`;
  connection.query(sql, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const agregar_stock = (data, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();

  const sql =
    "insert into stock (sucursal_idsucursal,codigo_idcodigo,cantidad) values (?)";

  const values = [
    [data.sucursal_idsucursal, data.codigo_idcodigo, data.cantidad],
  ];

  connection.query(sql, values, (err, results, fields) => {
    callback(results.insertId);
    if (data.factura_idfactura > 0) {
      let query_str = `INSERT INTO codigo_factura (
                stock_codigo_idcodigo,
                factura_idfactura,
                cantidad,
                costo)
                VALUES (${data.codigo_idcodigo}, ${data.factura_idfactura}, ${data.cantidad}, ${data.costo})`;
      //console.log(query_str)
      connection.query(query_str);
    }

    connection.end();
  });
};

const obtener_codigos_sin_stock_sucursal = (idsucursal, callback) => {
  const query = `SELECT c.* FROM codigo c WHERE c.idcodigo NOT IN (
            SELECT s.codigo_idcodigo FROM stock s WHERE s.sucursal_idsucursal=${idsucursal});`;
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const agregar_stock_lote = (data, callback) => {
  var _codigos_str = "";

  let _values = "";

  let update_queries = "";

  data.codigos.forEach((r) => {
    _values +=
      (_values.length > 0 ? "," : "") +
      `(${data.subgrupo},'${r.codigo}','descripcion',${r.costo})`; // "("+data.subgrupo,r.codigo,"descripcion",r.costo+")";
    _codigos_str += `'${r.codigo}',`;
    update_queries += `UPDATE stock s SET s.cantidad=${r.cantidad} WHERE s.codigo_idcodigo=${r.codigo} AND s.sucursal_idsucursal=${data.sucursal};`;
  });

  const query_insert_codigos =
    `INSERT ignore INTO codigo  (subgrupo_idsubgrupo, codigo, descripcion, costo) VALUES` +
    _values;

  const query_insert_stock = `INSERT ignore INTO stock  (sucursal_idsucursal, codigo_idcodigo, cantidad)  (
            SELECT ${data.sucursal}, c.idcodigo, 0 FROM codigo c WHERE c.codigo IN (${_codigos_str})
        )`;

  const logic = async (connection) => {
    await connection.query(query_insert_codigos);
    await connection.query(query_insert_stock);
    await connection.query(update_queries);
    return { msg: "ok" };
  };

  doTransaction(logic, callback);

  /*
  const connection = mysql_connection.getConnection();

  connection.connect();

  connection.query(query_insert_codigos, (err, res) => {
    connection.query(query_insert_stock, (_err, _res) => {
      connection.query(update_queries, (__err, __res) => {
        connection.end();
      });
    });
  });*/
};

const obtener_stock_sucursal = (idsucursal, idcodigo, callback) => {
  const connection = mysql_connection.getConnection();
  connection.connect();
  const sql = `select * from stock s where s.sucursal_idsucursal=${idsucursal} and s.codigo_idcodigo=${idcodigo};`;
  connection.query(sql, (err, rows) => {
    return callback(rows);
  });

  connection.end();
};
/* @Returns a list with stock for each branch */
const stock_codigo_sucursales = (idcodigo, callback) => {
  const query = `SELECT 
        if(st.sucursal_idsucursal is NULL,0, st.cantidad) AS 'cantidad',
        s.nombre AS 'sucursal'
         FROM sucursal s LEFT JOIN 
        (SELECT s1.cantidad, s1.sucursal_idsucursal FROM stock s1 WHERE s1.codigo_idcodigo = ${idcodigo})
        AS  st 
        ON st.sucursal_idsucursal = s.idsucursal; `;
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const descontar_cantidad_por_codigo = (_data, callback) => {
  const data = {
    cantidad: _data.cantidad,
    fksucursal: _data.sucursal,
    codigo: _data.codigo,
  };
  const connection = mysql_connection.getConnection();
  connection.connect();

  //check if code exists!

  connection.query(
    `SELECT c.idcodigo FROM stock s, codigo c WHERE c.idcodigo = s.codigo_idcodigo AND 
        c.codigo = '${data.codigo}'`,
    (err, _res) => {
      //console.log(" codigo existe?", JSON.stringify(_res))

      if (_res.length > 0) {
        //stock exists
        //console.log("el codigo existe")
        const query = `UPDATE stock s, codigo c 
                SET s.cantidad = (s.cantidad - ${data.cantidad} )
                WHERE 
                s.codigo_idcodigo = idcodigo AND 
                s.sucursal_idsucursal = ${data.fksucursal} AND 
                c.codigo='${data.codigo}';`;

        connection.query(query, (err, resp) => {
          callback(resp);
        });
      } else {
        //stock doesn't exists
        //console.log("EL CODIGO NO EXISTE")
        callback(-1);
      }

      connection.end();
    },
  );
};

const obtener_lista_stock_filtros = (data, callback) => {
  var tags = typeof data.etiquetas === "undefined" ? [] : data.etiquetas;

  //var _codigos = tags.length<1 ? ` ( select 0 as 'cnt', c.* from codigo c) ` : `( SELECT COUNT(1) AS 'cnt', c.* FROM codigo_has_tag ct , codigo c WHERE ct.fk_codigo = c.idcodigo AND ct.fk_etiqueta IN ( ${tags.map((_t,idx)=> `'${_t}'` )}) GROUP BY c.idcodigo )`
  var _codigos =
    tags.length < 1
      ? ` ( select 0 as 'cnt', c.* from codigo c) `
      : `(SELECT c.* FROM (SELECT COUNT(1) AS 'qtty', cht.fk_codigo FROM codigo_has_tag cht WHERE cht.fk_etiqueta IN (${tags.map(
          (_t, idx) => `'${_t}'`,
        )}) GROUP BY cht.fk_codigo) ci INNER JOIN codigo c ON c.idcodigo = ci.fk_codigo WHERE ci.qtty>=${
          tags.length
        })`;

  var order = " order by c.codigo asc";
  var limit = typeof data.limit === "undefined" ? "limit 100000" : "";

  if (typeof data.order !== "undefined") {
    switch (data.order) {
      case "alf_asc":
        order = " order by c.codigo asc";
        break;
      case "alf_desc":
        order = " order by c.codigo desc";
        break;
      case "precio_desc":
        order = " order by c.precio desc";
        break;
      case "precio_asc":
        order = " order by c.precio asc";
        break;
      case "cantidad_asc":
        order = " order by c.cantidad asc";
        break;
      case "cantidad_desc":
        order = " order by c.cantidad desc";
        break;
    }
  }

  const _query = `SELECT c.* FROM 
        (
            SELECT 
            sc.nombre as 'sucursal', 
            _c.stock_ideal,
            _c.stock_critico,
            s.cantidad,
            _c.idcodigo,
            _c.codigo,
            _c.descripcion, 
            _c.edad,
            _c.genero,
            _c.modo_precio,
            sg.multiplicador,
            _c.activo,
            if(_c.modo_precio=0, (ROUND((_c.costo * sg.multiplicador)/100)*100),if(_c.modo_precio = 1,sg.precio_defecto,_c.precio)) AS 'precio',
            sg.idsubgrupo,
            g.idgrupo,
            sf.idsubfamilia,
            f.idfamilia,
            f.nombre_corto as 'familia',
            sf.nombre_corto as 'subfamilia',
            g.nombre_corto as 'grupo',
            sg.nombre_corto as 'subgrupo',
            s.sucursal_idsucursal AS 'idsucursal',
            ctag.tags as 'etiquetas'
            FROM 
            familia f, 
            subfamilia sf, 
            grupo g, 
            subgrupo sg, 
            stock s,
            sucursal sc, 
            ${_codigos} _c left join  
                (SELECT cht.fk_codigo,GROUP_CONCAT(cht.fk_etiqueta) as 'tags' FROM codigo_has_tag cht GROUP BY cht.fk_codigo) ctag on ctag.fk_codigo=_c.idcodigo 
            WHERE 
            sc.idsucursal = s.sucursal_idsucursal AND 
            sg.grupo_idgrupo = g.idgrupo AND
            g.subfamilia_idsubfamilia = sf.idsubfamilia AND
            sf.familia_idfamilia = f.idfamilia AND
            _c.subgrupo_idsubgrupo = sg.idsubgrupo AND 
            _c.idcodigo = s.codigo_idcodigo 
        ) AS c
         WHERE
        (case when '${data.sucursal}'<>'-1' then c.idsucursal = ${
          data.sucursal
        } else true end) and
        (case when '${data.codigo_contenga_a}' <> '' then c.codigo like '%${
          data.codigo_contenga_a
        }%' else TRUE end) and
        (case when '${data.codigo_igual_a}' <> '' then c.codigo = '${
          data.codigo_igual_a
        }' else true end) and
        (case when '${data.precio_mayor_a}' <> '' then c.precio > '${
          data.precio_mayor_a
        }' else true end) and
        (case when '${data.precio_menor_a}' <> '' then c.precio < '${
          data.precio_menor_a
        }' else true end) and
        (case when '${data.precio_igual_a}' <> '' then c.precio = '${
          data.precio_igual_a
        }' else true end) and
        (case when '${data.cantidad_igual_a}' <> '' then c.cantidad = '${
          data.cantidad_igual_a
        }' else true end) and
        (case when '${data.cantidad_mayor_a}' <> '' then c.cantidad > '${
          data.cantidad_mayor_a
        }' else true end) and
        (case when '${data.cantidad_menor_a}' <> '' then c.cantidad < '${
          data.cantidad_menor_a
        }' else true end) and
        (case when '${data.descripcion}' <> '' then c.descripcion like '%${
          data.descripcion
        }%' else true end) and
        (case when '${data.subgrupo}' <> '' then c.idsubgrupo = '${
          data.subgrupo
        }' else true end) and
        (case when '${data.grupo}' <> '' then c.idgrupo = '${
          data.grupo
        }' else true end) and
        (case when '${data.subfamilia}' <> '' then c.idsubfamilia = '${
          data.subfamilia
        }' else true end) and
        (case when '${data.familia}' <> '' then c.idfamilia = '${
          data.familia
        }' else true end) and 
        (case when '${data.grupo_contenga_a || ""}' <> '' then c.grupo like '%${
          data.grupo_contenga_a
        }%' else true end)
        ${order}
         ${limit};
        `;
  //console.log(_query);
  const connection = mysql_connection.getConnection();
  connection.connect();

  connection.query(_query, (err, rows) => {
    callback(rows);
  });

  connection.end();
};

const obtener_stock_ventas = (filters, callback) => {
  const qtty_min =
    typeof filters.wouth_qtty === "undefined"
      ? "s.cantidad > 0 "
      : filters.wouth_qtty
        ? "true"
        : "s.cantidad > 0 ";

  var str = "-1";

  const idcodigo =
    typeof filters.idcodigo == "undefined" ? "-1" : filters.idcodigo;

  var _values = filters.filtroFamilias;

  _values.forEach((i) => {
    str += `${(str.length > 0 ? "," : "") + i}`;
  });

  const __filtro =
    typeof filters.filtroCod === "string" ? filters.filtroCod : "";

  //split
  const __parts = __filtro.split(" ");

  var __filtros_codigo = "";
  var __filtros_desc = "";

  __parts.forEach((r) => {
    __filtros_codigo +=
      (__filtros_codigo.length < 1 ? "" : " and ") + `c.codigo like '%${r}%' `;
  });
  __parts.forEach((r) => {
    __filtros_desc +=
      (__filtros_desc.length < 1 ? "" : " and ") +
      `concat(c.descripcion, ' ' , g.nombre_corto, ' ', sg.nombre_corto)  like '%${r}%' `;
  });
  //(case when '${idcodigo}' <> '-1' then c.idcodigo='${idcodigo}' else true end)
  const _query = `SELECT 
        c.idcodigo, 
        c.codigo, 
        c.descripcion ,
        if(c.modo_precio=0, (ROUND((c.costo * sg.multiplicador)/100)*100),if(c.modo_precio = 1,sg.precio_defecto,c.precio)) AS 'precio',
        if(c.modo_precio = 1,sg.precio_defecto_mayorista,c.precio_mayorista) AS 'precio_mayorista',
        sg.idsubgrupo,
        c.costo
        FROM stock s , codigo c, subgrupo sg, grupo g, subfamilia sf WHERE
        c.activo=1 AND 
        s.codigo_idcodigo = c.idcodigo AND 
        c.subgrupo_idsubgrupo = sg.idsubgrupo AND
        sg.grupo_idgrupo = g.idgrupo AND 
        g.subfamilia_idsubfamilia = sf.idsubfamilia AND
        (case when '${str}' <> '-1' then sf.familia_idfamilia IN (${str}) ELSE TRUE end) and 
        s.sucursal_idsucursal=${filters.idSucursal} and 
        (
        c.idcodigo='${idcodigo}' or 
        (
        ${
          __filtro.length < 1
            ? "true"
            : `((${__filtros_codigo}) or (${__filtros_desc}))`
        } 
        )
        )
        and
        ${qtty_min}
        order by LENGTH(c.codigo) asc LIMIT 300  
        ;`;

  //console.log(_query)

  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(_query, (err, rows) => {
    callback(rows);
  });
  connection.end();
};
const obtener_stock_detalles_venta = (
  { idcodigo, idsucursal, idcliente },
  callback,
) => {
  const _query = `SELECT 
        c.idcodigo,
        s.cantidad, 
        c.codigo, 
        if(c.modo_precio=0, (ROUND((c.costo * sg.multiplicador)/100)*100),if(c.modo_precio = 1,sg.precio_defecto,c.precio)) AS 'precio',
        c.descripcion,
        c.costo,
        sg.multiplicador,
        c.subgrupo_idsubgrupo,
        sg.precio_defecto_mayorista
        FROM stock s , codigo c, subgrupo sg
        WHERE 
        s.codigo_idcodigo = c.idcodigo AND 
        c.subgrupo_idsubgrupo = sg.idsubgrupo AND 
        c.idcodigo = ${idcodigo} AND
        s.sucursal_idsucursal = ${idsucursal};`;

  console.log(_query);

  doQuery(_query, (resp) => {
    callback(resp.data);
  });
};

const obtener_subgrupo_full = (callback) => {
  const query = `SELECT 
        f.nombre_corto AS 'familia',
        sf.nombre_corto AS 'subfamilia',
        g.nombre_corto AS 'grupo',
        sg.nombre_corto AS 'subgrupo',
        f.idfamilia,
        sf.idsubfamilia, 
        g.idgrupo,
        sg.idsubgrupo
        FROM familia f, subfamilia sf, grupo g, subgrupo sg WHERE
        sg.grupo_idgrupo = g.idgrupo AND
        g.subfamilia_idsubfamilia = sf.idsubfamilia AND
        sf.familia_idfamilia = f.idfamilia;`;

  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, rows) => {
    //console.log(rows)
    callback(rows);
  });
  connection.end();
};

const modificar_cantidad_categoria = (_data, callback) => {
  const data = {
    idfamilia: _data.tipo == "familia" ? _data.id : "-1",
    idsubfamilia: _data.tipo == "subfamilia" ? _data.id : "-1",
    idgrupo: _data.tipo == "grupo" ? _data.id : "-1",
    idsubgrupo: _data.tipo == "subgrupo" ? _data.id : "-1",
    idsucursal: _data.idsucursal,
    cantidad: _data.cantidad,
  };
  const query = `UPDATE 
        stock s, 
        codigo c, 
        subgrupo sg,
        grupo g,
        subfamilia sf
        SET s.cantidad = ${data.cantidad}
        WHERE
        s.sucursal_idsucursal=${data.idsucursal} AND 
        s.codigo_idcodigo = c.idcodigo AND
        c.subgrupo_idsubgrupo = sg.idsubgrupo AND 
        sg.grupo_idgrupo = g.idgrupo AND 
        g.subfamilia_idsubfamilia = sf.idsubfamilia AND 
        (case when '-1'<>'${data.idfamilia}' then sf.familia_idfamilia = ${data.idfamilia} ELSE TRUE END ) AND
        (case when '-1'<>'${data.idsubfamilia}' then sf.idsubfamilia = ${data.idsubfamilia} ELSE TRUE END ) AND 
        (case when '-1' <> '${data.idgrupo}' then g.idgrupo = ${data.idgrupo} ELSE TRUE END ) AND 
        (case when '-1' <> '${data.idsubgrupo}' then sg.idsubgrupo = ${data.idsubgrupo} ELSE TRUE END )
        ;
        `;
  //console.log(query)
  //return callback(null)
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, resp) => {
    callback(resp);
  });
  connection.end();
};

const modificar_cantidad = (data, callback) => {
  const _idfactura =
    typeof data.idfactura === "undefined" ? -1 : data.idfactura;

  const logic = async (connection) => {
    registrarMovimientos(
      [
        {
          productoId: data.idcodigo,
          usuarioId: data.fkusuario,
          tipo: "CORRECCION",
          cantidad: data.dif,
          referenciaTabla: "stock",
          referenciaId: data.idstock,
          sucursalId: data.fksucursal,
        },
      ],
      connection,
    );

    const _costo = typeof data.costo === "undefined" ? -1 : data.costo;

    if (_costo > -1) {
      await connection.query(
        `UPDATE codigo c SET c.costo=? WHERE c.idcodigo=?;`,
        [_costo, data.idcodigo],
      );
    }

    const _cantidad = data?.cant_modif ? data?.cant_modif : data.cantidad;
    if (_idfactura > 0) {
      const query2 = `INSERT INTO codigo_factura (
                stock_codigo_idcodigo,
                factura_idfactura,
                cantidad,
                costo)(
                        SELECT c.idcodigo, ?, ?, ?
                        FROM codigo c WHERE c.idcodigo IN (?);`;

      console.log(
        connection.format(query2, [
          data.idfactura,
          _cantidad,
          data.costo < 0 ? 0 : data.costo,
          data.idcodigo,
        ]),
      );

      await connection.query(query2, [
        data.idfactura,
        _cantidad,
        data.costo < 0 ? 0 : data.costo,
        data.idcodigo,
      ]);
    }

    return { msg: "OK" };
  };

  doTransaction(logic, callback);
};
const modificar_cantidad_lista = (data, callback) => {
  var query = "";

  data.codigos.forEach((c) => {
    query += `update stock s set s.cantidad=s.cantidad+${c.cantidad} where s.sucursal_idsucursal=${data.fksucursal} and s.codigo_idcodigo=${c.id};`;
  });

  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, response) => {
    callback(response);
    const _q = `INSERT INTO control_stock ( json, fkusuario, fksucursal, tipo, comentarios) VALUES ( '${JSON.stringify(
      data,
    )}', ${data.fkusuario}, ${data.fksucursal}, 'carga', 'carga');`;
    connection.query(_q);
    connection.end();
  });
};

const obtener_grilla_stock = (params, callback) => {
  let eje = params.eje || "-1";
  const query = `SELECT * 
        FROM 
        (
            SELECT 
            c.subgrupo_idsubgrupo,
            c.idcodigo,
            c.codigo ,   
            s.cantidad,
            c.stock_ideal,
            c.stock_critico,
            CAST(REPLACE(  REGEXP_SUBSTR(c.codigo, 'ESF[\+\-\.0-9]+'), 'ESF', '') AS DECIMAL(10,2)) AS 'esf_dec' ,
            CAST(REPLACE(  REGEXP_SUBSTR(c.codigo, 'CIL[\+\-\.0-9]+'), 'CIL', '') AS DECIMAL(10,2)) AS 'cil_dec' ,
            CAST(REPLACE(  REGEXP_SUBSTR(c.codigo, 'EJE[\+\-\.0-9]+'), 'EJE', '') AS DECIMAL(10,2)) AS 'eje_dec' ,
            REPLACE(  REGEXP_SUBSTR(c.codigo, 'ESF[\+\-\.0-9]+'), 'ESF', '')  AS 'esf',  
            REPLACE(  REGEXP_SUBSTR(c.codigo, 'CIL[\+\-\.0-9]+'), 'CIL', '')  AS 'cil',
            REPLACE(  REGEXP_SUBSTR(c.codigo, 'EJE[\+\-\.0-9]+'), 'EJE', '')  AS 'eje'
            FROM codigo c, stock s WHERE  
            s.sucursal_idsucursal=${params.idsucursal} AND 
            s.codigo_idcodigo = c.idcodigo AND 
            c.subgrupo_idsubgrupo=${params.idsubgrupo} AND
            (case when '${eje}'<>'-1' then ${eje} = REPLACE(  REGEXP_SUBSTR(c.codigo, 'EJE[\+\-\.0-9]+'), 'EJE', '') else true end)
        
        ) AS c
        ORDER BY
        c.esf, c.cil, c.eje;
        `;
  //console.log(query)
  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, rows) => {
    callback(rows);
  });
  connection.end();
};

const distribuir_cantidad_a_sucursales = (data, callback) => {
  var query = `INSERT ignore INTO stock (codigo_idcodigo, sucursal_idsucursal,cantidad)
                (
                SELECT 
                c.idcodigo,
                s.idsucursal,
                ${data.cantidad_inicial}
                FROM 
                (SELECT s0.idsucursal FROM sucursal s0 WHERE s0.idsucursal IN (${data.idsucursales.map((s) => s)})) s,
                codigo c,
                subgrupo sg,
                grupo g, 
                subfamilia sf 
                WHERE
                c.pending=1 AND 
                c.subgrupo_idsubgrupo=sg.idsubgrupo AND 
                sg.grupo_idgrupo = g.idgrupo AND
                g.subfamilia_idsubfamilia = sf.idsubfamilia AND 
                (case when '${data.idsubgrupo}'<>'0' then sg.idsubgrupo=${data.idsubgrupo} ELSE TRUE END ) AND 
                (case when '${data.idgrupo}'<>'0' then g.idgrupo=${data.idgrupo} ELSE TRUE END ) AND 
                (case when '${data.idsubfamilia}'<>'0' then sf.idsubfamilia=${data.idsubfamilia} ELSE TRUE END ) AND 
                (case when '${data.idfamilia}'<>'0' then sf.familia_idfamilia=${data.idfamilia} ELSE TRUE END )
                );`;
  console.log(query);
  doQuery(query, (result) => {
    console.log(result);
    doQuery("update codigo c set c.pending=0 where c.pending=1;", () => {
      callback({ ok: 1 });
    });
  });
};

const modificar_cantidad_ideal = (data, callback) => {
  const query = `update stock s set s.cantidad_ideal = ? where s.sucursal_idsucursal = ? and s.codigo_idcodigo = ?;`;
  const params = [
    data.cantidad_ideal,
    data.sucursal_idsucursal,
    data.codigo_idcodigo,
  ];
  doTransaction(async (connection) => {
    await connection.query(query, params);
    return { ok: 1 };
  }, callback);
};

module.exports = {
  verificar_cantidades_productos,
  obtener_subgrupo_full,
  agregar_stock,
  obtener_stock,
  obtener_stock_por_subgrupo,
  obtener_detalle_stock_sucursal,
  obtener_detalle_stock_sucursal_v2,
  search_stock,
  incrementar_cantidad,
  obtener_codigos_sin_stock_sucursal,
  agregar_stock_lote,
  obtener_stock_sucursal,
  stock_codigo_sucursales,
  search_stock_envio,
  descontar_cantidad_por_codigo,
  obtener_lista_stock_filtros,
  obtener_stock_ventas,
  obtener_stock_detalles_venta,
  modificar_cantidad_categoria,
  modificar_cantidad,
  modificar_cantidad_lista,
  obtener_grilla_stock,
  distribuir_cantidad_a_sucursales,
  modificar_cantidad_ideal,
};

/*
  const _idfactura =
    typeof data.idfactura === "undefined" ? -1 : data.idfactura;

  const _costo = typeof data.costo === "undefined" ? -1 : data.costo;

  const query = `update stock s set s.cantidad=${data.cantidad} where s.sucursal_idsucursal=${data.fksucursal} and s.codigo_idcodigo=${data.idcodigo}`;

  const connection = mysql_connection.getConnection();
  connection.connect();
  connection.query(query, (err, response) => {
    callback(response);
  });

  if (_costo > -1) {
    connection.query(
      `UPDATE codigo c SET c.costo=${_costo} WHERE c.idcodigo=${data.idcodigo};`,
    );
  }

  const _cantidad = data?.cant_modif ? data?.cant_modif : data.cantidad;

  if (_idfactura > 0) {
    const query2 = `INSERT INTO codigo_factura (
                stock_codigo_idcodigo,
                factura_idfactura,
                cantidad,
                costo)(
                        SELECT c.idcodigo, '${data.idfactura}', '${
                          _cantidad
                        }', '${data.costo < 0 ? 0 : data.costo}' 
                        FROM codigo c WHERE c.idcodigo IN (${data.idcodigo}));`;

    connection.query(query2, (err, response) => {});
  }

  connection.end();*/
