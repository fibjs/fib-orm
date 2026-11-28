import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { Sync } from "../../../sql-ddl-sync/index";
import * as Utilities from '../../Utilities';

import type { FxOrmProperty } from '../../Typo/property';
import type { FxOrmDMLDriver } from '../../Typo/DMLDriver';
import type { FxOrmError } from '../../Typo/Error';

function setIndex (p: Record<string, FxOrmProperty.NormalizedProperty>, v: FxOrmProperty.NormalizedProperty, k: string) {
	v.index = true;
	p[k] = v;
};

export const doSync: FxOrmDMLDriver.DMLDriver['doSync'] = function (
	this: FxOrmDMLDriver.DMLDriver,
	opts: any,
) {
	opts = opts || ({} as any);
	const syncInstance = new Sync({
		...opts.allow_drop_column && { suppressColumnDrop: false },
		dbdriver: this.db,
		debug: function (text: string) {
			process.env.DEBUG_SQLDDLSYNC && (global as any).console.log("> %s", text);
		}
	});

	if (opts.repair_column)
		syncInstance.strategy = 'mixed'

	if (this.customTypes) {
		for (let k in this.customTypes) {
			syncInstance.defineType(k, this.customTypes[k]);
		}
	}

	syncInstance.defineCollection(opts.table, opts.allProperties, {
		comment: opts.tableComment
	});

	for (
		let i = 0, props = {} as Record<string, FxOrmProperty.NormalizedProperty>;
		i < opts.many_associations.length;
		i++
	) {
		props = {};

		Object.assign(props, opts.many_associations[i].mergeId);
		Object.assign(props, opts.many_associations[i].mergeAssocId);
		Object.entries(props).forEach(([k, v]) => setIndex(props, v, k))
		Object.assign(props, opts.many_associations[i].props);

		syncInstance.defineCollection(
			opts.many_associations[i].mergeTable,
			props
		);
	}

	syncInstance.sync();

	return this;
};

export const doDrop: FxOrmDMLDriver.DMLDriver['doDrop'] = function (
	this: FxOrmDMLDriver.DMLDriver, opts: any
) {
	opts = opts || ({} as any);
	let drop_queries = [], pending: number, err: FxOrmError.ExtendedError | undefined;

	drop_queries.push(`DROP TABLE IF EXISTS ${this.query.escapeId(opts.table)}`);

	for (let i = 0; i < opts.many_associations.length; i++) {
		drop_queries.push(`DROP TABLE IF EXISTS ${this.query.escapeId(opts.many_associations[i].mergeTable)}`);
	}

	pending = drop_queries.length;

	for (let i = 0; i < drop_queries.length; i++) {
		err = Utilities.catchBlocking(this.execQuery, [drop_queries[i]], { thisArg: this }).error
		if (err || --pending === 0)
			break
	}

	return this;
};