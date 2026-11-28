import type {
	FxSqlQueryChainBuilder,
	FxSqlQuerySubQuery
} from "../../../sql-query/Query";

import type { FxOrmDMLDriver } from "../../Typo/DMLDriver";

export function buildBaseConditionsToQuery (
	this: FxOrmDMLDriver.DMLDriver,
	q: FxSqlQueryChainBuilder.ChainBuilder__Select,
	base_table: string,
	base_conditions?: FxSqlQuerySubQuery.SubQueryConditions,
	top_conditions?: FxSqlQuerySubQuery.SubQueryConditions,
) {
	if (top_conditions && Object.keys(top_conditions).length) {
		q = q.where(null as any, top_conditions);
	}

	if (base_conditions && Object.keys(base_conditions).length) {
		q = q.where(base_table, base_conditions);
	}

	return q;
}

export function buildMergeToQuery (
	this: FxOrmDMLDriver.DMLDriver,
	q: FxSqlQueryChainBuilder.ChainBuilder__Select,
	merges: FxOrmDMLDriver.DMLDriver_FindOptions['merge'],
) {
	if (merges?.length) {			
		merges.forEach(merge => {
			/**
			 * you should always pass alias as `merge.from.table` --- it's need indicate where base_conditions;
			 * you dont need pass alias as `merge.to.table` --- it's dont need indicate where base_conditions;
			 */
			q
				.from(merge.from.table, merge.from.field as any, merge.to.table!, merge.to.field as any)
				.select(merge.select);
			
			/**
			 * this means merge where base_conditions is not empty
			 * 
			 * merge.where[0] is aliased table name,
			 * merge.where[1] is where base_conditions
			 */
			if (merge.where && Object.keys(merge.where[1]).length) {
				q = q.where(merge.where[0], merge.where[1]);
			}			
		});
	}

	return q;
}

export function buildExistsToQuery (
	this: FxOrmDMLDriver.DMLDriver,
	q: FxSqlQueryChainBuilder.ChainBuilder__Select,
	table_alias: string,
	exists: FxOrmDMLDriver.DMLDriver_FindOptions['exists'],
) {
	if (exists) {
		for (let k in exists) {
			const exist_item = exists[k];
			q.whereExists(
				exist_item.table,
				table_alias,
				exist_item.link,
				exist_item.conditions
			);
		}
	}
}

export function buildOrderToQuery (
	this: FxOrmDMLDriver.DMLDriver,
	q: FxSqlQueryChainBuilder.ChainBuilder__Select,
	order: FxOrmDMLDriver.DMLDriver_FindOptions['order'],
) {
	if (order) {
		// A chain can combine the initial `order` option with later order()
		// calls.  SQL Server rejects the same column twice in ORDER BY, so keep
		// only the last direction requested for each column.
		const seen = new Set<string>();
		const deduped: typeof order = [];
		const orderKey = (item: typeof order[number]) => {
			if (!Array.isArray(item[1]))
				return String(item[0]);

			let sql = String(item[0]);
			let argIndex = 0;
			sql = sql.replace(/\?\?/g, () => String((item[1] as any[])[argIndex++]));
			const match = sql.match(/^\s*[\["`]?([A-Za-z_][\w$]*)/);
			return match ? match[1] : sql;
		};

		for (let i = order.length - 1; i >= 0; i--) {
			const key = orderKey(order[i]);
			if (seen.has(key))
				continue;
			seen.add(key);
			deduped.unshift(order[i]);
		}

		for (let i = 0; i < deduped.length; i++) {
			q.order(deduped[i][0], deduped[i][1]);
		}
	}
}

export function getKnexInstance (
	driver: FxOrmDMLDriver.DMLDriver
) {
	if (!driver.query.knex)
		throw new Error(`[getKnexInstance] driver.query.knex must be init firstly!`);

	Object.defineProperty(driver, 'knex', {
		get () {
			return driver.getQuery().knex;
		},
		configurable: false,
	});
}
