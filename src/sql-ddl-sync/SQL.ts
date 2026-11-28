import type { FxOrmSqlDDLSync__SQL } from './Typo/SQL';
import { getSqlQueryDialect } from './Utils';
import type { FxDbDriverNS } from "../db-driver/Typo";

export function CREATE_TABLE (
	options: FxOrmSqlDDLSync__SQL.TableOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	let sql = "CREATE TABLE " + getSqlQueryDialect(db_type).escapeId(options.name) + " (" + options.columns!.join(", ");

	if (options.keys && options.keys.length > 0) {
		sql += ", PRIMARY KEY (" + options.keys.map(function (val) {
			return getSqlQueryDialect(db_type).escapeId(val);
		}).join(", ") + ")";
	}

	sql += ")";

	if (options.comment && db_type === 'mysql') {
		sql += ` COMMENT ${getSqlQueryDialect(db_type).escapeVal(options.comment)}`;
	}

	return sql;
};

export function ALTER_TABLE_COMMENT (
	db_type: FxDbDriverNS.DriverType,
	table: string,
	comment?: string
) {
	switch (db_type) {
		case 'mysql': {
			return `ALTER TABLE ${getSqlQueryDialect(db_type).escapeId(table)} COMMENT ${getSqlQueryDialect(db_type).escapeVal(comment || '')}`;
		}
		case 'psql': {
			return `COMMENT ON TABLE ${getSqlQueryDialect(db_type).escapeId(table)} IS ${comment ? getSqlQueryDialect(db_type).escapeVal(comment) : 'null'}`;
		}
		case 'dm': {
			return `COMMENT ON TABLE ${getSqlQueryDialect(db_type).escapeId(table)} IS ${comment ? getSqlQueryDialect(db_type).escapeVal(comment) : 'null'}`;
		}
		case 'mssql': {
			const nv = (value: string) => `N'${String(value).replace(/'/g, "''")}'`;
			const args = `@name=N'MS_Description', @value=${nv(comment || '')}, @level0type=N'SCHEMA', @level0name=@schema, @level1type=N'TABLE', @level1name=${nv(table)}`;
			return `DECLARE @schema sysname = SCHEMA_NAME(); BEGIN TRY EXEC sp_updateextendedproperty ${args} END TRY BEGIN CATCH EXEC sp_addextendedproperty ${args} END CATCH`;
		}
		case 'sqlite':
		default: {
			throw new Error(`[SQL] ALTER_TABLE_COMMENT: not supported db_type: ${db_type}!`)
		}
	}
}

export function DROP_TABLE (
	options: FxOrmSqlDDLSync__SQL.TableOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const sql = "DROP TABLE " + getSqlQueryDialect(db_type).escapeId(options.name);

	return sql;
};

export function CHECK_TABLE_HAS_COLUMN (
	options: FxOrmSqlDDLSync__SQL.CheckTableHasColumnOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const eid = getSqlQueryDialect(db_type).escapeId;
	const evalue = getSqlQueryDialect(db_type).escapeVal;
	const sql = [
		db_type === 'mysql'
		? `SHOW FULL COLUMNS FROM ${eid(options.name)} LIKE ${evalue(options.column)}`
		: db_type === 'dm'
		? `SELECT COLUMN_NAME FROM ALL_TAB_COLUMNS WHERE TABLE_NAME = UPPER(${evalue(options.name)}) AND COLUMN_NAME = UPPER(${evalue(options.column)}) AND OWNER = USER`
		: db_type === 'mssql'
		? `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ${evalue(options.name)} AND COLUMN_NAME = ${evalue(options.column)} AND TABLE_SCHEMA = SCHEMA_NAME()`
		: `SHOW COLUMNS FROM ${eid(options.name)} LIKE ${evalue(options.column)}`
	].filter(x => x).join('')

	return sql;
};

export function ALTER_TABLE_ADD_COLUMN (
	options: FxOrmSqlDDLSync__SQL.AddColumnOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const sql = [
		"ALTER TABLE " + getSqlQueryDialect(db_type).escapeId(options.name),
		" ADD " + options.column,
		db_type !== 'dm' && db_type !== 'mssql' && options.after && " AFTER " + getSqlQueryDialect(db_type).escapeId(options.after),
		db_type !== 'dm' && db_type !== 'mssql' && options.first && " FIRST",
	].filter(x => x).join('')

	return sql;
};

export function ALTER_TABLE_RENAME_COLUMN (
	opts: FxOrmSqlDDLSync__SQL.AlertColumnRenameOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const eid = getSqlQueryDialect(db_type).escapeId;
	const evalue = getSqlQueryDialect(db_type).escapeVal;

	if (db_type === 'mssql') {
		return `EXEC sp_rename ${evalue(`${opts.name}.${opts.oldColName}`)}, ${evalue(opts.newColName)}, 'COLUMN'`;
	}

	const sql = "ALTER TABLE "	+ eid(opts.name) +
	          " RENAME COLUMN " + eid(opts.oldColName) + " TO " + eid(opts.newColName);

  return sql;
}

export function ALTER_TABLE_MODIFY_COLUMN (
	options: FxOrmSqlDDLSync__SQL.AlterColumnOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const sql = "ALTER TABLE " + getSqlQueryDialect(db_type).escapeId(options.name) +
	          (db_type === 'mssql' ? " ALTER COLUMN " : " MODIFY ") + options.column;
			  
	return sql;
};

export function ALTER_TABLE_DROP_COLUMN (
	options: FxOrmSqlDDLSync__SQL.AlterColumnOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const sql = "ALTER TABLE " + getSqlQueryDialect(db_type).escapeId(options.name) +
	          (db_type === 'dm' || db_type === 'mssql' ? " DROP COLUMN " : " DROP ") + getSqlQueryDialect(db_type).escapeId(options.column);

	return sql;
};

export function CREATE_INDEX (
	options: FxOrmSqlDDLSync__SQL.IndexOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const sql = "CREATE" + (options.unique ? " UNIQUE" : "") + " INDEX " + getSqlQueryDialect(db_type).escapeId(options.name) +
	          " ON " + getSqlQueryDialect(db_type).escapeId(options.collection!) +
	          " (" + options.columns!.map(function (col) { return getSqlQueryDialect(db_type).escapeId(col); }) + ")";
	
	return sql;
};

export function DROP_INDEX (
	options: FxOrmSqlDDLSync__SQL.IndexOptions,
	db_type: FxDbDriverNS.DriverType,
) {
	const sql = db_type === 'dm'
		? "DROP INDEX " + getSqlQueryDialect(db_type).escapeId(options.name)
		: "DROP INDEX " + getSqlQueryDialect(db_type).escapeId(options.name) +
		  " ON " + getSqlQueryDialect(db_type).escapeId(options.collection!);

	return sql;
};

// export function RENAME_TABLE (options, driver: FxOrmSqlDDLSync__Driver.Driver) {
//  const sql = "ALTER TABLE " + options.oldCollectionName + " RENAME TO " + options.newCollectionName + " ;";
// }