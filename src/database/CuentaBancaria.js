const { doQuery, doQueryV2 } = require("./helpers/queriesHelper");

const agregarCuentaBancaria = async (data, callback) => {
  console.log("agregando cuenta bancaria");
  console.log(data);

  const _data = [
    data.alias,
    data.numero,
    data.tipo_cuenta,
    data.moneda ?? "ARS",
    data.fk_banco,
  ];
  const query = `insert into banco_cuenta_bancaria (alias, numero, tipo_cuenta, moneda, fk_banco) values (?,?,?,?,?)`;
  
  const response = await doQueryV2(query, _data);

  callback(response);
};

const listaCuentasBancarias = (callback) => {
  const query = `select * from banco_cuenta_bancaria;`;
  console.log(query);
  doQuery(query, (response) => {
    console.log(JSON.stringify(response));
    callback(response);
  });
};

const activarCuentaBancaria = ({ idcuenta, activo }, callback) => {
  const query = `update banco_cuenta_bancaria bc set bc.activo=${activo} where bc.id_cuenta=${idcuenta}`;
  doQuery(query, (response) => {
    callback(response);
  });
};

const obtenerTiposCuentas = (callback) => {
  const query = `select * from banco_tipo_cuenta;`;
  doQuery(query, (response) => {
    callback(response);
  });
};

module.exports = {
  agregarCuentaBancaria,
  listaCuentasBancarias,
  activarCuentaBancaria,
  obtenerTiposCuentas,
};
