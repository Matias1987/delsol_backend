const db = require("../database/FondoFijo");

// Create FondoFijo
function createFondoFijo(params, callback) {
    db.create(params, response=>{
        callback(response)
    });
}

// Get all FondoFijo
async function getAllFondoFijo(callback) {
    const response =  await db.getAll();
    callback(response)
}

function crearGasto(data, callback){
    db.crearGasto(data,response=>{
        callback(response)
    })
}

module.exports = {
    createFondoFijo,
    getAllFondoFijo,
    crearGasto,
};