import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import * as UpdateSet from './Set';
import * as Where from './Where';

import type { FxSqlQuerySql } from "./Typo/Sql";
import type { FxSqlQuery } from "./Typo/Query";
import type { FxSqlQueryDialect } from "./Typo/Dialect";
import type { FxSqlQuerySubQuery } from "./Typo/SubQuery";
import type { FxSqlQueryChainBuilder } from "./Typo/Query-ChainBuilder";
import { ChainBuilderBase } from "./Helpers";

export class UpdateQuery extends ChainBuilderBase implements FxSqlQueryChainBuilder.ChainBuilder__Update {
    private opts: FxSqlQuery.QueryOptions;

	private sql: FxSqlQuerySql.SqlQueryChainDescriptor = {
		where : []
	};

	constructor(Dialect: FxSqlQueryDialect.Dialect, opts: FxSqlQuery.QueryOptions) {
        super(Dialect);
		this.opts = opts;
	}

	into(table: string) {
		this.sql.table = table;
		return this;
	}
	set (values: FxSqlQuerySql.DataToSet) {
		this.sql.set = values;
		return this;
	}
	where (...whereConditions: FxSqlQuerySubQuery.SubQueryBuildDescriptor['wheres'][]) {
		for (let i = 0; i < whereConditions.length; i++) {
			this.sql.where!.push({
				table: null as any,
				wheres: whereConditions[i]
			});
		}
		return this;
	}
	build () {
		const sqlBuilder = this.Dialect.knex(this.sql.table)

		UpdateSet.build(sqlBuilder, this.Dialect, this.sql.set!, this.opts)
		Where.build(sqlBuilder, this.Dialect, this.sql.where!, this.opts)

		return sqlBuilder.toQuery();
	}
}