
export async function asignarSubgrupoMayorista(
    connection,
    {
        idsubgrupo,
        idsucursal,
        cantidad_defecto,
        idgrupo_mayorista
    }
) {
    // Inserta o actualiza stock para todos los productos
    // pertenecientes al subgrupo indicado.
    const [stockResult] = await connection.query(
        `
        INSERT INTO stock (
            sucursal_idsucursal,
            codigo_idcodigo,
            cantidad
        )
        SELECT
            ?,
            c.idcodigo,
            ?
        FROM codigo c
        WHERE c.subgrupo_idsubgrupo = ?
        ON DUPLICATE KEY UPDATE
            cantidad = VALUES(cantidad)
        `,
        [
            idsucursal,
            cantidad_defecto,
            idsubgrupo
        ]
    );

    // Asocia grupo mayorista con subgrupo
    await connection.query(
        `
        INSERT INTO grupo_has_subgrupo (
            id_grupo,
            id_subgrupo
        )
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE
            id_grupo = VALUES(id_grupo)
        `,
        [
            idgrupo_mayorista,
            idsubgrupo
        ]
    );

    return {
        stockAfectado: stockResult.affectedRows,
        idsubgrupo,
        idsucursal,
        cantidad_defecto,
        idgrupo_mayorista
    };
}