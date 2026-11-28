import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const util = require("util");
import * as helpers from '../Helpers';
import type { FxSqlQueryDialect } from "../Typo/Dialect";
import type { FxSqlQuery } from "../Typo/Query";
import type { FxSqlQuerySql } from "../Typo/Sql";

const DataTypes = {
    id:    'INT IDENTITY(1,1) NOT NULL PRIMARY KEY',
    int:   'INTEGER',
    float: 'DOUBLE',
    bool:  'BIT',
    text:  'TEXT'
};

const escape = function (
    query: FxSqlQuerySql.SqlFragmentStr,
    args: FxSqlQuerySql.SqlAssignmentValues
) {
    return helpers.escapeQuery(Dialect, query, args);
}

const escapeId = function (...args: ({
    str: string,
    escapes: string[],
} | string)[]) {
    return args.map(function (el): string {
        if (typeof el == "object") {
            return el.str.replace(/\?:(id|value)/g, function (m) {
                if (m == "?:id") {
                    return escapeId(el.escapes.shift()!);
                }
                return escapeVal(el.escapes.shift()!);
            });
        }
        return el.split(".").map(function (ele): string {
            return "\"" + ele.replace(/\"/g, "\"\"") + "\"";
        }).join(".");
    }).join(".");
};

const escapeVal = function (this: any, val: any, timeZone?: FxSqlQuery.FxSqlQueryTimezone): string {
    if (val === undefined || val === null || typeof val === "symbol") {
        return 'NULL';
    }

    if (Array.isArray(val)) {
        if (val.length === 1 && Array.isArray(val[0])) {
            return "(" + val[0].map((v: any) => escapeVal.call(this, v)) + ")";
        }
        return "(" + val.map((v: any) => escapeVal.call(this, v)).join(", ") + ")";
    }

    if (util.isDate(val)) {
        return "'" + helpers.dateToString(val, timeZone || "local", { dialect: 'dm' }) + "'";
    }

    if (Buffer.isBuffer(val)) {
        return helpers.bufferToString(val, 'dm');
    }

    switch (typeof val) {
        case "number":
            if (!isFinite(val)) {
                val = val.toString();
                break;
            }
            return val.toString();
        case "boolean":
            return val ? "1" : "0";
        case "function":
            return val(Dialect);
        case "string":
            break;
        case "bigint":
            return val.toString();
        default:
            val = JSON.stringify(val);
    }

    return "'" + val.replace(/\'/g, "''") + "'";
};

const Dialect: FxSqlQueryDialect.Dialect = ({
    type: 'dm' as const,
    DataTypes,
    escape,
    escapeId,
    escapeVal,
    limitAsTop: false,
    knex: null as any
} as any);

export default Dialect