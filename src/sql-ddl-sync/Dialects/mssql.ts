import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import * as FxORMCore from '../../orm-core/index';
import {type IProperty, transformer} from "../../orm-property/index";

import * as SQL from '../SQL';
import type { FxOrmSqlDDLSync__DbIndex } from "../Typo/DbIndex";
import type { FxOrmSqlDDLSync__Dialect } from "../Typo/Dialect";
import { getSqlQueryDialect, arraify } from '../Utils';

const Transformer = transformer('mssql')

type IDialect = FxOrmSqlDDLSync__Dialect.Dialect<Class_DbConnection>;

function q() {
    return getSqlQueryDialect('mssql');
}

function expose<T>(fn: () => T, cb?: any) {
    const exposedErrResults = FxORMCore.Utils.exposeErrAndResultFromSyncMethod(fn);
    FxORMCore.Utils.throwErrOrCallabckErrResult(exposedErrResults, { no_throw: true, callback: cb });
    return exposedErrResults.result;
}

function columnNameOf(row: any) {
    return row.COLUMN_NAME ?? row.column_name;
}

function indexNameOf(row: any) {
    return row.INDEX_NAME ?? row.index_name;
}

function columnNameOfIndex(row: any) {
    return row.COLUMN_NAME ?? row.column_name;
}

function isUniqueOf(row: any) {
    const value = row.IS_UNIQUE ?? row.is_unique;
    return value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true';
}

function fetchPrimaryKeys(dbdriver: any, name: string) {
    const rows = dbdriver.execute(
        q().escape(
            [
                "SELECT k.COLUMN_NAME ",
                "FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS t ",
                "JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE k ",
                "ON t.CONSTRAINT_NAME = k.CONSTRAINT_NAME ",
                "AND t.TABLE_SCHEMA = k.TABLE_SCHEMA ",
                "AND t.TABLE_NAME = k.TABLE_NAME ",
                "WHERE t.CONSTRAINT_TYPE = 'PRIMARY KEY' ",
                "AND t.TABLE_NAME = ? ",
                "AND t.TABLE_SCHEMA = SCHEMA_NAME()"
            ].join(''),
            [name]
        )
    );

    const set = new Set<string>();
    rows.forEach((row: any) => {
        const col = columnNameOf(row);
        if (col) set.add(String(col));
    });
    return set;
}

export const hasCollectionSync: IDialect['hasCollectionSync'] = function (
    dbdriver, name
): boolean {
    const rows = dbdriver.execute(
        q().escape(
            "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = ? AND TABLE_SCHEMA = SCHEMA_NAME()",
            [name]
        )
    ) as any[]
    return rows.length > 0;
};

export const hasCollection: IDialect['hasCollection'] = function (
    dbdriver, name, cb
) {
    expose(() => hasCollectionSync(dbdriver, name), cb);
};

export const addPrimaryKeySync: IDialect['addPrimaryKeySync'] = function (
    dbdriver, tableName, columnName
) {
    return dbdriver.execute(
        q().escape(
            "ALTER TABLE ?? ADD CONSTRAINT ?? PRIMARY KEY(??)",
            [tableName, columnName + "_PK", columnName]
        )
    )
};

export const addPrimaryKey: IDialect['addPrimaryKey'] = function (
    dbdriver, tableName, columnName, cb
) {
    expose(() => addPrimaryKeySync(dbdriver, tableName, columnName), cb);
};

export const dropPrimaryKeySync: IDialect['dropPrimaryKeySync'] = function (
    dbdriver, tableName, columnName
) {
    const rows = dbdriver.execute(
        q().escape(
            "SELECT kc.name FROM sys.key_constraints kc WHERE kc.parent_object_id = OBJECT_ID(?) AND kc.type = 'PK'",
            [tableName]
        )
    ) as any[];
    const constraint = rows.length ? (rows[0].name ?? rows[0].NAME) : null;

    return dbdriver.execute(
        q().escape(
            "ALTER TABLE ?? DROP CONSTRAINT ??",
            [tableName, constraint || (tableName + "_PK")]
        )
    )
};

export const dropPrimaryKey: IDialect['dropPrimaryKey'] = function (
    dbdriver, tableName, columnName, cb
) {
    expose(() => dropPrimaryKeySync(dbdriver, tableName, columnName), cb);
};

export const addForeignKeySync: IDialect['addForeignKeySync'] = function (
    dbdriver, tableName, options
) {
    return dbdriver.execute(
        q().escape(
            "ALTER TABLE ?? ADD CONSTRAINT ?? FOREIGN KEY(??) REFERENCES ??(??)",
            [tableName, options.name + "_fk", options.name, options.references.table, options.references.column]
        )
    )
};

export const addForeignKey: IDialect['addForeignKey'] = function (
    dbdriver, tableName, options, cb
) {
    expose(() => addForeignKeySync(dbdriver, tableName, options), cb);
};

export const dropForeignKeySync: IDialect['dropForeignKeySync'] = function (
    dbdriver, tableName, columnName
) {
    return dbdriver.execute(
        q().escape(
            "ALTER TABLE ?? DROP CONSTRAINT ??",
            [tableName, columnName + "_fk"]
        )
    )
};

export const dropForeignKey: IDialect['dropForeignKey'] = function (
    dbdriver, tableName, columnName, cb
) {
    expose(() => dropForeignKeySync(dbdriver, tableName, columnName), cb);
};

export const getCollectionColumnsSync: IDialect['getCollectionColumnsSync'] = function (
    dbdriver, name
) {
    return dbdriver.execute(
        q().escape(
            [
                "SELECT c.*, ",
                "COLUMNPROPERTY(OBJECT_ID(QUOTENAME(c.TABLE_SCHEMA) + '.' + QUOTENAME(c.TABLE_NAME)), c.COLUMN_NAME, 'IsIdentity') AS IS_IDENTITY, ",
                "CONVERT(NVARCHAR(MAX), ep.value) AS COMMENT ",
                "FROM INFORMATION_SCHEMA.COLUMNS c ",
                "LEFT JOIN sys.extended_properties ep ",
                "ON ep.major_id = OBJECT_ID(QUOTENAME(c.TABLE_SCHEMA) + '.' + QUOTENAME(c.TABLE_NAME)) ",
                "AND ep.minor_id = COLUMNPROPERTY(OBJECT_ID(QUOTENAME(c.TABLE_SCHEMA) + '.' + QUOTENAME(c.TABLE_NAME)), c.COLUMN_NAME, 'ColumnId') ",
                "AND ep.name = 'MS_Description' ",
                "WHERE c.TABLE_NAME = ? AND c.TABLE_SCHEMA = SCHEMA_NAME() ",
                "ORDER BY c.ORDINAL_POSITION"
            ].join(''),
            [name]
        )
    ) as any[];
};

export const getCollectionColumns: IDialect['getCollectionColumns'] = function (
    dbdriver, name, cb
) {
    expose(() => getCollectionColumnsSync(dbdriver, name), cb);
};

export const getCollectionPropertiesSync: IDialect['getCollectionPropertiesSync'] = function (
    dbdriver, name
) {
    const cols = getCollectionColumnsSync(dbdriver, name)
    const pkSet = fetchPrimaryKeys(dbdriver as any, name);

    const props = {} as { [col: string]: IProperty };

    for (let i = 0; i < cols.length; i++) {
        const colInfo = cols[i];
        const mapsToRaw = columnNameOf(colInfo);
        const mapsTo = mapsToRaw !== undefined ? String(mapsToRaw) : '';
        const prop = Transformer.rawToProperty(colInfo, {
            collection: name,
        }).property;

        if (mapsTo && pkSet.has(String(mapsTo))) {
            prop.primary = true;
            prop.key = true;
        }

        if (mapsTo) props[mapsTo] = prop;
    }

    return props;
};

export const getCollectionProperties: IDialect['getCollectionProperties'] = function (
    dbdriver, name, cb
) {
    expose(() => getCollectionPropertiesSync(dbdriver, name), cb);
};

export const createCollectionSync: IDialect['createCollectionSync'] = function (
    dbdriver, name, columns, keys, opts
) {
    return dbdriver.execute(
        SQL.CREATE_TABLE({
            name: name,
            columns: columns,
            keys: keys,
            comment: opts?.comment
        }, 'mssql')
    )
};

export const createCollection: IDialect['createCollection'] = function (
    dbdriver, name, columns, keys, opts, cb
) {
    expose(() => createCollectionSync(dbdriver, name, columns, keys, opts), cb);
};

export const dropCollectionSync: IDialect['dropCollectionSync'] = function (
    dbdriver, name
) {
    return dbdriver.execute(
        SQL.DROP_TABLE({ name: name }, 'mssql')
    )
};

export const dropCollection: IDialect['dropCollection'] = function (
    dbdriver, name, cb
) {
    expose(() => dropCollectionSync(dbdriver, name), cb);
};

export const hasCollectionColumnsSync: IDialect['hasCollectionColumnsSync'] = function (
    dbdriver, name, column
) {
    const columns = arraify(column)
    let res: null | any[] = null, has = false
    try {
        has = columns.every(
            columnName =>
                (res = dbdriver.execute(
                    SQL.CHECK_TABLE_HAS_COLUMN({
                        name: name,
                        column: columnName,
                    }, 'mssql')
                )) && !!(res && res.length)
        )
    } catch (error) {
        has = false
    }

    return has
};

export const hasCollectionColumns: IDialect['hasCollectionColumns'] = function (
    dbdriver, name, column, cb
) {
    expose(() => hasCollectionColumnsSync(dbdriver, name, column), cb);
};

export const addCollectionColumnSync: IDialect['addCollectionColumnSync'] = function (
    dbdriver, name, column, after_column
) {
    return dbdriver.execute(
        SQL.ALTER_TABLE_ADD_COLUMN({
            name: name,
            column: column,
            after: after_column,
            first: !after_column
        }, 'mssql')
    )
};

export const addCollectionColumn: IDialect['addCollectionColumn'] = function (
    dbdriver, name, column, after_column, cb
) {
    expose(() => addCollectionColumnSync(dbdriver, name, column, after_column), cb);
};

export const renameCollectionColumnSync: IDialect['renameCollectionColumnSync'] = function (
    dbdriver, name, oldColName, newColName
) {
    const objectName = `${name}.${oldColName}`;
    return dbdriver.execute(
        `EXEC sp_rename ${q().escapeVal(objectName)}, ${q().escapeVal(newColName)}, 'COLUMN'`
    )
};

export const renameCollectionColumn: IDialect['renameCollectionColumn'] = function (
    dbdriver, name, oldColName, newColName, cb
) {
    expose(() => renameCollectionColumnSync(dbdriver, name, oldColName, newColName), cb);
};

export const modifyCollectionColumnSync: IDialect['modifyCollectionColumnSync'] = function (
    dbdriver, name, column
) {
    return dbdriver.execute(
        SQL.ALTER_TABLE_MODIFY_COLUMN({
            name: name,
            column: column
        }, 'mssql')
    )
};

export const modifyCollectionColumn: IDialect['modifyCollectionColumn'] = function (
    dbdriver, name, column, cb
) {
    expose(() => modifyCollectionColumnSync(dbdriver, name, column), cb);
};

export const dropCollectionColumnSync: IDialect['dropCollectionColumnSync'] = function (
    dbdriver, name, column
) {
    return dbdriver.execute(
        SQL.ALTER_TABLE_DROP_COLUMN({
            name: name,
            column: column
        }, 'mssql')
    )
};

export const dropCollectionColumn: IDialect['dropCollectionColumn'] = function (
    dbdriver, name, column, cb
) {
    expose(() => dropCollectionColumnSync(dbdriver, name, column), cb);
};

export const getCollectionIndexesSync: IDialect['getCollectionIndexesSync'] = function (
    dbdriver, name
) {
    const rows = dbdriver.execute(
        q().escape(
            [
                "SELECT i.name AS INDEX_NAME, i.is_unique AS IS_UNIQUE, c.name AS COLUMN_NAME ",
                "FROM sys.indexes i ",
                "JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id ",
                "JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id ",
                "WHERE i.object_id = OBJECT_ID(?) ",
                "AND i.is_primary_key = 0 AND i.name IS NOT NULL ",
                "ORDER BY i.name, ic.key_ordinal"
            ].join(''),
            [name]
        )
    ) as any[]

    const indexes = {} as Record<string, FxOrmSqlDDLSync__DbIndex.DbIndexInfo>;

    for (let i = 0; i < rows.length; i++) {
        const index_name = indexNameOf(rows[i]);
        const column_name = columnNameOfIndex(rows[i]);

        if (!index_name) continue;

        if (!indexes.hasOwnProperty(index_name)) {
            indexes[index_name] = {
                columns: [],
                unique: isUniqueOf(rows[i])
            };
        }

        indexes[index_name].columns.push(column_name);
    }

    return indexes;
};

export const getCollectionIndexes: IDialect['getCollectionIndexes'] = function (
    dbdriver, name, cb
) {
    expose(() => getCollectionIndexesSync(dbdriver, name), cb);
};

export const addIndexSync: IDialect['addIndexSync'] = function (
    dbdriver, indexName, unique, collection, columns
) {
    return dbdriver.execute(
        SQL.CREATE_INDEX({
            name: indexName,
            unique: unique,
            collection: collection,
            columns: columns
        }, 'mssql')
    )
};

export const addIndex: IDialect['addIndex'] = function (
    dbdriver, indexName, unique, collection, columns, cb
) {
    expose(() => addIndexSync(dbdriver, indexName, unique, collection, columns), cb);
};

export const removeIndexSync: IDialect['removeIndexSync'] = function (
    dbdriver, collection, name
) {
    return dbdriver.execute(
        SQL.DROP_INDEX({
            name: name,
            collection: collection
        }, 'mssql')
    )
};

export const removeIndex: IDialect['removeIndex'] = function (
    dbdriver, collection, name, cb
) {
    expose(() => removeIndexSync(dbdriver, collection, name), cb);
};

export const toRawType: IDialect['toRawType'] = function (
    property, ctx
) {
    return Transformer.toStorageType(property, {
        collection: ctx.collection,
        customTypes: ctx.driver?.customTypes,
        escapeVal: q().escapeVal
    });
};