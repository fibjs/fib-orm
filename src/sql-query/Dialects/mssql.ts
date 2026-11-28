import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const util = require("util");
import * as helpers from '../Helpers';
import type { FxSqlQueryDialect } from "../Typo/Dialect";
import type { FxSqlQuery } from "../Typo/Query";
import type { FxSqlQuerySql } from "../Typo/Sql";

const DataTypes = {
	id:    'INT IDENTITY(1,1) NOT NULL PRIMARY KEY',
	int:   'INT',
	float: 'FLOAT',
	bool:  'BIT',
	text:  'TEXT'
};

const escape = function (
	query: FxSqlQuerySql.SqlFragmentStr,
	args: FxSqlQuerySql.SqlAssignmentValues
) {
	return helpers.escapeQuery(Dialect, query, args);
}

function escapeId (...els: any[]) {
	return els.map(function (el) {
		if (typeof el == "object") {
			return el.str.replace(/\?:(id|value)/g, function (m: string) {
				if (m == "?:id") {
					return escapeId(el.escapes.shift()!);
				}

				return escapeVal(el.escapes.shift()!);
			});
		}
		return "[" + el + "]";
	}).join(".");
};

const escapeVal = function (this: any, val: any, timeZone?: FxSqlQuery.FxSqlQueryTimezone): any {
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
		return "'" + helpers.dateToString(val, timeZone || "local", { dialect: 'mssql' }) + "'";
	}

	if (Buffer.isBuffer(val)) {
		return helpers.bufferToString( val, 'mssql');
	}

	switch (typeof val) {
		case "number":
			if (!isFinite(val)) {
				val = val.toString();
				break;
			}
			return val;
		case "boolean":
			return val ? 1 : 0;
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
	type: 'mssql' as const,
	DataTypes,
	escape,
	escapeId,
	escapeVal,
	limitAsTop: true,
	knex: null as any
} as any);

export default Dialect