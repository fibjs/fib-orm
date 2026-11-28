import { escapeValForKnex } from './Helpers';
import type { FxSqlQueryDialect } from './Typo/Dialect';
import type { FxSqlQueryChainBuilder } from './Typo/Query-ChainBuilder';
import type { FxSqlQuerySql } from './Typo/Sql';

export function build (
	knexQueryBuilder: import("../knex/types").Knex.QueryBuilder,
	Dialect: FxSqlQueryDialect.Dialect,
	set: FxSqlQuerySql.DataToSet,
	opts: FxSqlQueryChainBuilder.ChainBuilderOptions
): void {
	opts = opts || {};

	if (!set || set.length === 0) {
		return ;
	}

	const safeSet: typeof set = {};

	for (let k in set) {
		safeSet[k] = escapeValForKnex(set[k], Dialect, opts)
	}

	knexQueryBuilder.update(safeSet);
};