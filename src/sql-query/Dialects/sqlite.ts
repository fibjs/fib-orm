import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import mysql from './mysql';
const util = require("util");
import * as helpers from '../Helpers';
import type { FxSqlQueryDialect } from "../Typo/Dialect";
import type { FxSqlQuery } from "../Typo/Query";
import type { FxSqlQuerySql } from "../Typo/Sql";

const DataTypes = {
	isSQLITE: true,
	id:      'INTEGER PRIMARY KEY AUTOINCREMENT',
	int:     'INTEGER',
	float:   'FLOAT(12,2)',
	bool:    'TINYINT(1)',
	text:    'TEXT'
};

function escape (
	query: FxSqlQuerySql.SqlFragmentStr,
	args: FxSqlQuerySql.SqlAssignmentValues
) {
	return helpers.escapeQuery(Dialect, query, args);
}

const escapeId = mysql.escapeId;

function escapeVal (this: any, val: any, timeZone?: FxSqlQuery.FxSqlQueryTimezone): any {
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
		return "'" + helpers.dateToString(val, timeZone || "local", { dialect: 'sqlite' }) + "'";
	}

	if (Buffer.isBuffer(val)) {
		return helpers.bufferToString( val, 'sqlite');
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
	type: 'sqlite' as const,
	DataTypes,
	escape,
	escapeId,
	escapeVal,
	limitAsTop: false,
	knex: null as any
} as any);

export default Dialect