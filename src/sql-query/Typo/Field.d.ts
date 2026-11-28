import type { FxSqlQueryDialect } from './Dialect'
import type { FxSqlQuerySql } from './Sql'

export namespace FxSqlQueryColumns {
	export type SelectInputArgType = string | FxSqlQuerySql.SqlSelectFieldItemDescriptor

	export interface FieldItemTypeMap {
		[key: string]: FxSqlQueryDialect.DialectFieldType
	}
}