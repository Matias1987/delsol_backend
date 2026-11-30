const db = require("../database");

const crear = async (data) => {

    const sql = `
        INSERT INTO inventario_control
        (
            sucursal_idsucursal,
            usuario_idusuario,
            fecha_inicio,
            estado,
            observaciones
        )
        VALUES (
            ?,
            ?,
            NOW(),
            'ABIERTO',
            ?
        )
    `;

    const [result] =
        await db.execute(sql, [
            data.sucursal_idsucursal,
            data.usuario_idusuario,
            data.observaciones || null
        ]);

    return result.insertId;
};

const listar = async (
    filtros = {}
) => {

    const {
        estado,
        sucursalId
    } = filtros;

    let sql = `
        SELECT

            ic.*,

            s.nombre AS sucursal,

            u.nombre AS usuario

        FROM inventario_control ic

        INNER JOIN sucursal s
            ON s.idsucursal =
               ic.sucursal_idsucursal

        INNER JOIN usuario u
            ON u.idusuario =
               ic.usuario_idusuario

        WHERE 1 = 1
    `;

    const params = [];

    if (estado) {

        sql += `
            AND ic.estado = ?
        `;

        params.push(estado);
    }

    if (sucursalId) {

        sql += `
            AND ic.sucursal_idsucursal = ?
        `;

        params.push(sucursalId);
    }

    sql += `
        ORDER BY ic.idcontrol DESC
    `;

    const [rows] =
        await db.execute(
            sql,
            params
        );

    return rows;
};

const obtenerPorId = async (
    idControl
) => {

    const [rows] =
        await db.execute(
            `
            SELECT *
            FROM inventario_control
            WHERE idcontrol = ?
            `,
            [idControl]
        );

    return rows[0];
};

const actualizar = async (
    idControl,
    data
) => {

    const sql = `
        UPDATE inventario_control
        SET
            observaciones = ?
        WHERE idcontrol = ?
        AND estado = 'ABIERTO'
    `;

    const [result] =
        await db.execute(
            sql,
            [
                data.observaciones,
                idControl
            ]
        );

    return result;
};

const finalizar = async (
    idControl
) => {

    const sql = `
        UPDATE inventario_control
        SET
            estado = 'FINALIZADO',
            fecha_fin = NOW()
        WHERE idcontrol = ?
        AND estado = 'ABIERTO'
    `;

    const [result] =
        await db.execute(
            sql,
            [idControl]
        );

    return result;
};

module.exports = {
    crear,
    listar,
    obtenerPorId,
    actualizar,
    finalizar
};
