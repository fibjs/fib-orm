import { ChainBuilderBase, escapeValForKnex } from "./Helpers";
import type { FxSqlQueryDialect } from "./Typo/Dialect";
import type { FxSqlQuerySql } from "./Typo/Sql";
import type { FxSqlQueryChainBuilder } from "./Typo/Query-ChainBuilder";

export class InsertQuery extends ChainBuilderBase implements FxSqlQueryChainBuilder.ChainBuilder__Insert {
    private opts: FxSqlQueryChainBuilder.ChainBuilderOptions;

	private sql: FxSqlQuerySql.SqlQueryChainDescriptor = {};

	constructor(Dialect: FxSqlQueryDialect.Dialect, opts: FxSqlQueryChainBuilder.ChainBuilderOptions) {
        super(Dialect);
		this.opts = opts;
	}

	into (table: string) {
		this.sql.table = table;
		return this;
	}
	set (values: FxSqlQuerySql.DataToSet) {
		this.sql.set = values;
		return this;
	}
	build () {
		const sqlBuilder = this.Dialect.knex(this.sql.table);
		const col_vals = {} as {[k: string]: any};

		if (this.sql.hasOwnProperty("set")) {
			let val = null;
			for (let k in this.sql.set) {
				val = escapeValForKnex(this.sql.set[k], this.Dialect, this.opts);;

				col_vals[k] = val;
			}

			sqlBuilder.insert(col_vals)
		}

		return sqlBuilder.toQuery();
	}
}