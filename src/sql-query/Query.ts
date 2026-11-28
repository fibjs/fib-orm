import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
/// <reference lib="es2017" />

const util = require('util');

import { DialectTypes } from "./Helpers";

import FKnex from '../knex/knex';
import { CreateQuery } from "./Create";
import { SelectQuery } from "./Select";
import { InsertQuery } from "./Insert";
import { UpdateQuery } from "./Update";
import { RemoveQuery } from "./Remove";

import ComparatorsHash from './Comparators';
import * as Helpers from './Helpers';
export { Helpers };
import * as Dialects from './Dialects';
export { Dialects };
import type { FxSqlQuery } from './Typo/Query';
import type { FxSqlQueryDialect } from './Typo/Dialect';

export const comparators = ComparatorsHash;
export const Text: FxSqlQuery.TypedQueryObjectWrapper<"text"> = buildQueryType<"text">("text");

function mountDialect (
	this: Query,
	Dialect: Query['Dialect']
) {
	const knexClientMap: Record<string, string> = {
		dm: 'pg'
	};
	Object.defineProperty(this, 'Dialect', {
		value: util.extend({}, Dialect),
		writable: false,
		configurable: false
	})

	const knexClient = knexClientMap[this.Dialect.type] || this.Dialect.type;
	const knexInst = FKnex({ client: knexClient, useNullAsDefault: true });

	Object.defineProperty(this.Dialect, 'knex', {
		value: knexInst,
		writable: false,
		configurable: false
	})

	Object.defineProperty(this, 'knex', {
		value: knexInst,
		writable: false,
		configurable: false
	})
}
export class Query implements FxSqlQuery.Class_Query {
	readonly Dialect!: FxSqlQueryDialect.Dialect
	
	/* @internal */
	readonly knex!: FxSqlQuery.Class_Query['knex'];

	private opts: FxSqlQuery.QueryOptions
	private _fns: any = {}
	private _proxyFn (fn_name: string) {
		if (!this._fns[fn_name]) {
			switch (fn_name) {
				case 'escape':
					this._fns[fn_name] = Helpers.escapeQuery.bind(Helpers, this.Dialect)
					break
				case 'escapeId':
					this._fns[fn_name] = this.Dialect.escapeId.bind(this.Dialect)
					break
				case 'escapeVal':
					this._fns[fn_name] = this.Dialect.escapeVal.bind(this.Dialect)
					break
			}
		}

		return this._fns[fn_name]
	}

	constructor (_opts?: string | FxSqlQuery.QueryOptions) {
		let opts: FxSqlQuery.QueryOptions = null as any
		if (typeof _opts === "string") {
			if (!DialectTypes.includes(_opts as FxSqlQueryDialect.DialectType))
				throw `invalid dialect type ${_opts}`

			opts = { dialect: _opts as FxSqlQueryDialect.DialectType };
		} else {
			opts = {..._opts};
		}
		this.opts = opts

		opts.dialect = opts.dialect || 'mysql';

		mountDialect.call(this, Dialects[opts.dialect]);

		this.escape = this._proxyFn('escape')
		this.escapeId = this._proxyFn('escapeId')
		this.escapeVal = this._proxyFn('escapeVal')
	}

	escape: FxSqlQueryDialect.Dialect['escape']
	escapeId: FxSqlQueryDialect.Dialect['escapeId']
	escapeVal: FxSqlQueryDialect.Dialect['escapeVal']

	create() {
		return new CreateQuery(this.Dialect);
	}
	select () {
		return new SelectQuery(this.Dialect, this.opts);
	}
	insert () {
		return new InsertQuery(this.Dialect, this.opts);
	}
	update () {
		return new UpdateQuery(this.Dialect, this.opts);
	}
	remove () {
		return new RemoveQuery(this.Dialect, this.opts);
	}
}

function buildQueryType<T = string, TD = any>(type: T): FxSqlQuery.TypedQueryObjectWrapper<T, TD> {
	return function (data: TD) {
		var o: FxSqlQuery.TypedQueryObject<T, TD> = {
			data: data
		} as any;

		Object.defineProperty(o, "type", {
			value: function () {
				return type;
			},
			enumerable: false
		});

		return o;
	};
}

export * from './Typo/index';