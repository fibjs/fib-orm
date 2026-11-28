import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const events = require("events");

import type { FxDbDriverNS, IDbDriver } from "../db-driver/index";
import * as SqlQuery from '../sql-query/Query';
const Enforces = require("@fibjs/enforce");

import type { FxOrmCoreCallbackNS } from "../orm-core/index";
import type { FxOrmDb } from "./Typo/Db";
import type { FxOrmNS } from "./Typo/ORM";
import type { FxOrmError } from "./Typo/Error";

import * as Utilities from "./Utilities";
import * as Settings from "./Settings";
import { addAdapter, getAdapter } from "./Adapters";
import ORMError from "./Error";
import * as validators from "./Validators";
import * as Helpers from "./Helpers";
import * as singleton from "./Singleton";
import { ORM } from './ORM';

import * as Property from "./Property";
export { Property };

import './Patch/fib-cache';

function isOrmLikeErrorEmitter(parsedDBDriver: IDbDriver | FxOrmNS.ORMLike): parsedDBDriver is FxOrmNS.ORMLike {
	return !parsedDBDriver.hasOwnProperty('host') && parsedDBDriver instanceof events.EventEmitter
}

export function connectSync(opts?: string | FxDbDriverNS.DBConnectionConfig): ORM {
	Helpers.selectArgs(arguments, function (type, arg) {
		switch (type) {
			default:
				opts = arg;
				break
		}
	});

	const dbdriver = Helpers.buildDbDriver(opts!);

	/**
	 * @pointless
	 */
	if (isOrmLikeErrorEmitter(dbdriver)) {
		const errWaitor = Utilities.getErrWaitor(true);
		dbdriver.on('connect', (err: FxOrmError.ExtendedError) => {
			errWaitor.err = err;
			errWaitor.evt!.set();
		});
		errWaitor.evt!.wait();

		if (errWaitor.err)
			throw errWaitor.err;

		return dbdriver as unknown as ORM;
	}

	let adapterName = dbdriver.config.protocol!.replace(/:$/, '');
	let orm: ORM | undefined;

	const syncResult = Utilities.catchBlocking(() => {
		const DMLDriver = getAdapter(adapterName);
		const settings = Settings.Container(Settings.defaultSettingsInstance.get('*'));
		const driver = new DMLDriver(dbdriver.uri as any, null as any, {
			debug: dbdriver.extend_config.debug ? dbdriver.extend_config.debug : settings.get("connection.debug"),
			settings: settings
		});

		driver.connect();

		orm = new ORM(adapterName, driver, settings);

		return orm;
	});

	if (syncResult.error && Utilities.isDriverNotSupportedError(syncResult.error)) {
		syncResult.error = new ORMError("Connection protocol not supported - have you installed the database driver for " + adapterName + "?", 'NO_SUPPORT');
	}

	Utilities.takeAwayResult(syncResult, { no_throw: false });

	return orm!;
}

export function connect<T extends IDbDriver.ISQLConn = any>(
	uri?: string | FxDbDriverNS.DBConnectionConfig,
	cb?: FxOrmCoreCallbackNS.ExecutionCallback<ORM>
): ORM {
	let args = Array.prototype.slice.apply(arguments);
	Helpers.selectArgs(args, function (type, arg) {
		switch (type) {
			case 'function':
				cb = arg;
				break
		}
	});
	args = args.filter((x: any) => x !== cb);

	const syncResponse = Utilities.catchBlocking<ORM>(connectSync, args);

	let orm: ORM | undefined;
	if (syncResponse.error)
		orm = Utilities.ORM_Error(syncResponse.error, cb) as ORM;
	else
		orm = syncResponse.result as ORM;

	Utilities.takeAwayResult(syncResponse, {
		// no throw it, it could be processed with event handler
		no_throw: true,
		callback: cb
	});

	process.nextTick(() => {
		orm.emit("connect", syncResponse.error, !syncResponse.error ? orm : null);
	});

	return orm;
};

export { ORM } from './ORM';

/**
 * @description just re-export from @fibjs/enforce for convenience, you can also use `orm.enforce` for orm instances
 */
export const enforce = Enforces;

export const settings = Settings.defaultSettingsInstance;

export function use(
	connection: FxOrmDb.Database,
	proto: string,
	opts: FxOrmNS.IUseOptions,
	cb: (err: Error | null, db?: FxOrmNS.ORM) => void
): any {
	if (typeof opts === "function") {
		cb = opts;
		opts = {} as FxOrmNS.IUseOptions;
	}

	try {
		const DMLDriver = getAdapter(proto);
		const settings = Settings.Container(Settings.defaultSettingsInstance.get('*'));
		const driver = new DMLDriver(null as any, connection, {
			debug: (opts.query && opts.query.debug === 'true'),
			settings: settings
		});

		return cb(null, new ORM(proto, driver, settings) as any);
	} catch (err) {
		return cb(err as Error);
	}
};

export {
	addAdapter,
	Helpers,
	validators,
	Settings,
	singleton,
};

/* @internal */
export const ErrorCodes = ORMError.codes;

export function definePlugin<TOpts extends object>(definition: FxOrmNS.PluginConstructFn<TOpts>) {
	return definition;
}

export function defineModel<T = any>(definition: (db: FxOrmNS.ORM) => T): typeof definition {
	return definition;
}

export type { FxOrmNS } from './Typo/ORM';
export type { FxOrmModel } from './Typo/model';
export type { FxOrmInstance } from './Typo/instance';
export type { FxOrmAssociation } from './Typo/assoc';
export type { FxOrmProperty } from './Typo/property';
export type { FxOrmSettings } from './Typo/settings';
export type { FxOrmValidators } from './Typo/Validators';
export type { FxOrmError } from './Typo/Error';

/* @internal */
export type { FxOrmQuery } from './Typo/query';
/* @internal */
export type { FxOrmDb } from './Typo/Db';
/* @internal */
export type { FxOrmDMLDriver } from './Typo/DMLDriver';
/* @internal */
export type { FxOrmHook } from './Typo/hook';

// /* @internal */
// export { FxOrmAdapter } from './Typo/Adapter';
// /* @internal */
// export { FxOrmPatch } from './Typo/patch';
// /* @internal */
// export { FxOrmSynchronous } from './Typo/synchronous';

/**
 * @deprecated use FxOrmNS.ORM directly
 */
export type ORMInstance = FxOrmNS.ORM

/** @deprecated use _Query.Text instead */
export const Text = SqlQuery.Text;
/** @deprecated use SqlQuery.comparators.between instead */
export const between = SqlQuery.comparators.between;
/** @deprecated use SqlQuery.comparators.not_between instead */
export const not_between = SqlQuery.comparators.not_between;
/** @deprecated use SqlQuery.comparators.like instead */
export const like = SqlQuery.comparators.like;
/** @deprecated use SqlQuery.comparators.not_like instead */
export const not_like = SqlQuery.comparators.not_like;
/** @deprecated use SqlQuery.comparators.eq instead */
export const eq = SqlQuery.comparators.eq;
/** @deprecated use SqlQuery.comparators.ne instead */
export const ne = SqlQuery.comparators.ne;
/** @deprecated use SqlQuery.comparators.gt instead */
export const gt = SqlQuery.comparators.gt;
/** @deprecated use SqlQuery.comparators.gte instead */
export const gte = SqlQuery.comparators.gte;
/** @deprecated use SqlQuery.comparators.lt instead */
export const lt = SqlQuery.comparators.lt;
/** @deprecated use SqlQuery.comparators.lte instead */
export const lte = SqlQuery.comparators.lte;
/** @deprecated use SqlQuery.comparators.in instead */
const _in = SqlQuery.comparators.in;
export { _in as in };
/** @deprecated use SqlQuery.comparators.not_in instead */
export const not_in = SqlQuery.comparators.not_in;
