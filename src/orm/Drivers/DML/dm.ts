import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import type { FxDbDriverNS, IDbDriver } from "../../../db-driver/index";
import type { FxOrmDMLDriver } from "../../Typo/DMLDriver";
import type { FxOrmDb } from "../../Typo/Db";
import type { FxOrmQuery } from "../../Typo/query";
import type { FxOrmProperty } from "../../Typo/property";
import type { FxOrmCommon } from "../../Typo/_common";

import * as Debug from '../../Debug';
const util = require("util");

import { Database } from "../DB/dm";
import * as shared from './_shared';
import * as DDL from './_ddl-sql';
import {type FxSqlQuery, Query} from "../../../sql-query/Query";
import * as Sync from '../../../sql-ddl-sync/index';
import * as utils from './_utils';
import * as Utilities from "../../Utilities";
import { filterFieldsOnFind, safeParseJson } from "./_dml-helpers";

export const Driver: FxOrmDMLDriver.DMLDriverConstructor = function (
    this: FxOrmDMLDriver.DMLDriver,
    config: FxDbDriverNS.DBConnectionConfig,
    connection: FxOrmDb.Database<Class_DbConnection>,
    opts: FxOrmDMLDriver.DMLDriverOptions
) {
    this.dialect = 'dm';
    this.opts = opts || <FxOrmDMLDriver.DMLDriverOptions>{};

    this.customTypes = {};

    Object.defineProperty(this, 'db', {
        value: connection || new Database(config),
        writable: false
    });

    Object.defineProperty(this, 'sqlDriver', {
        value: this.db,
        writable: false
    });

    Object.defineProperty(this, 'config', {
        value: this.db.config,
        writable: false
    });
    if (!this.config.timezone) this.config.timezone = "local";

    Object.defineProperty(this, 'ddlSync', {
        value: Sync.dialect(this.dialect),
        writable: false
    });
    Object.defineProperty(this, 'query', {
        value: new Query({ dialect: this.dialect, timezone: this.config.timezone }),
        writable: false
    });

    utils.getKnexInstance(this);

    this.aggregate_functions = ["ABS", "CEIL", "FLOOR", "ROUND",
        "AVG", "MIN", "MAX",
        "LOG", "LOG2", "LOG10", "EXP", "POWER",
        "ACOS", "ASIN", "ATAN", "COS", "SIN", "TAN",
        "CONV", ["RANDOM", "RAND"], "RADIANS", "DEGREES",
        "SUM", "COUNT",
        "DISTINCT"];
} as any as FxOrmDMLDriver.DMLDriverConstructor;

util.extend(Driver.prototype, shared, DDL);

Driver.prototype.ping = function (
    this: FxOrmDMLDriver.DMLDriver, cb?: FxOrmCommon.VoidCallback
) {
    this.db.ping();

    if (cb)
        setImmediate(cb);

    return this;
};

Driver.prototype.on = function (
    this: FxOrmDMLDriver.DMLDriver, ev: string, cb?: FxOrmCommon.VoidCallback
) {
    if (ev == "error") {
        if (cb) this.db.eventor.on("error", cb);
        if (cb) this.db.eventor.on("unhandledError", cb);
    }
    return this;
};

Driver.prototype.connect = function (
    this: FxOrmDMLDriver.DMLDriver, cb?: FxOrmCommon.GenericCallback<IDbDriver>
) {
    const syncResponse = Utilities.catchBlocking(() => {
        return this.db.connect()
    })

    Utilities.takeAwayResult(syncResponse, { callback: cb });

    return syncResponse.result;
};

Driver.prototype.reconnect = function (
    this: FxOrmDMLDriver.DMLDriver,
    cb?: any
) {
    const connOpts = this.config.href || this.config;

    (this as any).db = new Database(connOpts);

    const syncResponse = Utilities.catchBlocking(() => {
        return this.connect()
    })

    if (typeof cb === 'function')
        cb(null, syncResponse.result);

    return syncResponse.result;
};

Driver.prototype.close = function (
    this: FxOrmDMLDriver.DMLDriver, cb?: FxOrmCommon.VoidCallback
) {
    const errResults = Utilities.catchBlocking(
        () => this.db.close()
    )

    Utilities.takeAwayResult(errResults, { no_throw: !!cb, callback: cb });
    return errResults.result;
};

Driver.prototype.getQuery = function (this: FxOrmDMLDriver.DMLDriver): FxSqlQuery.Class_Query {
    return this.query;
};

Driver.prototype.execSimpleQuery = function <T = any>(
    query: string, cb?: FxOrmCommon.GenericCallback<T>
) {
    if (this.opts.debug) {
        Debug.sql('dm', query);
    }

    return this.db.query(query, cb);
};

Driver.prototype.find = function (
    this: FxOrmDMLDriver.DMLDriver, selectFields, table, conditions, opts
) {
    const { from_tuple, pure_table, alias } = Utilities.parseTableInputForSelect(table);

    const __pointTypeMapsTo = opts.__pointTypeMapsTo || [];

    filterFieldsOnFind({
        dmlDriver: this,
        pointPropertiesMapsTo: __pointTypeMapsTo,
    }, {
        selectFields,
    })

    const ctx = {
        table,
        fromTuple: from_tuple,
        selectFields,
        selectVirtualFields: opts.selectVirtualFields || []
    };
    let q = this.query.select();
    q = (((opts?.generateSqlSelect || Utilities.DEFAULT_GENERATE_SQL_QUERY_SELECT) as any).call(this, ctx, q) || q) as any;

    if (opts.offset) {
        q.offset(opts.offset);
    }
    if (typeof opts.limit == "number") {
        q.limit(opts.limit);
    } else if (opts.offset) {
        q.limit('18446744073709551615');
    }

    (utils.buildBaseConditionsToQuery as any).apply(this, [q, pure_table, conditions, opts.topConditions]);
    (utils.buildOrderToQuery as any).apply(this, [q, opts.order]);
    (utils.buildMergeToQuery as any).apply(this, [q, opts.merge, conditions]);
    (utils.buildExistsToQuery as any).apply(this, [q, alias, opts.exists]);

    const results = this.execSimpleQuery(q.build());

    if (__pointTypeMapsTo.length > 0 && Array.isArray(results)) {
        results.forEach(item => {
            __pointTypeMapsTo.forEach(field => {
                item[field] = safeParseJson(item[field]);
            });
        })
    }

    return results;
};

Driver.prototype.count = function (
    this: FxOrmDMLDriver.DMLDriver, table, conditions, opts, cb?
) {
    const { from_tuple, pure_table, alias } = Utilities.parseTableInputForSelect(table);
    const q = this.query.select()
        .from(from_tuple)
        .count(null, 'c');

    (utils.buildBaseConditionsToQuery as any).apply(this, [q, pure_table, conditions]);
    (utils.buildMergeToQuery as any).apply(this, [q, opts.merge, conditions]);
    (utils.buildExistsToQuery as any).apply(this, [q, alias, opts.exists]);

    return this.execSimpleQuery(q.build(), cb);
};

Driver.prototype.insert = function (
    this: FxOrmDMLDriver.DMLDriver, table, data, keyProperties, cb?
) {
    const q = this.query.insert()
        .into(table)
        .set(data)
        .build();

    const syncResponse = Utilities.catchBlocking(() => {
        let info;
        const singleKeyProp = keyProperties && keyProperties.length === 1 ? keyProperties[0] : null;
        const isIdentityKey = !!(singleKeyProp && (singleKeyProp.serial || singleKeyProp.type === 'serial'));
        const explicitIdentity = !!(isIdentityKey && data[singleKeyProp.mapsTo!] !== undefined && data[singleKeyProp.mapsTo!] !== null);
        if (explicitIdentity) {
            this.execSimpleQuery(`SET IDENTITY_INSERT ${this.query.escapeId(table)} ON`);
            try {
                info = this.execSimpleQuery(q);
            } finally {
                this.execSimpleQuery(`SET IDENTITY_INSERT ${this.query.escapeId(table)} OFF`);
            }
        } else {
            info = this.execSimpleQuery(q);
        }

        const ids: FxOrmQuery.InsertResult = {};

        if (keyProperties) {
            if (keyProperties.length == 1) {
                const keyProp = keyProperties[0];
                const isIdentityKey = !!(keyProp.serial || keyProp.type === 'serial');
                if (isIdentityKey) {
                    if (info && info.hasOwnProperty("insertId") && info.insertId !== 0) {
                        ids[keyProp.name] = info.insertId;
                    } else {
                        let identityRes = null;
                        try {
                            identityRes = this.execSimpleQuery('SELECT @@IDENTITY as id');
                        } catch (e) {}
                        if (identityRes && identityRes[0] && identityRes[0].id !== undefined && identityRes[0].id !== null) {
                            ids[keyProp.name] = identityRes[0].id;
                        } else {
                            ids[keyProp.name] = data[keyProp.mapsTo!];
                        }
                    }
                } else {
                    ids[keyProp.name] = data[keyProp.mapsTo!];
                }
            } else {
                for (let i = 0, prop: FxOrmProperty.NormalizedProperty; i < keyProperties.length; i++) {
                    prop = keyProperties[i];
                    ids[prop.name] = data[prop.mapsTo!];
                }
            }
        }

        return ids
    })

    Utilities.takeAwayResult(syncResponse, { callback: cb });

    return syncResponse.result;
};

Driver.prototype.update = function (
    this: FxOrmDMLDriver.DMLDriver, table, changes, conditions, cb?
) {
    var q = this.query.update()
        .into(table)
        .set(changes)
        .where(conditions)
        .build();

    return this.execSimpleQuery(q, cb);
};

Driver.prototype.remove = function (
    this: FxOrmDMLDriver.DMLDriver, table, conditions, cb?
) {
    var q = this.query.remove()
        .from(table)
        .where(conditions)
        .build();

    return this.execSimpleQuery(q, cb);
};

Driver.prototype.clear = function (
    this: FxOrmDMLDriver.DMLDriver, table, cb?
) {
    var q = "TRUNCATE TABLE " + this.query.escapeId(table);

    return this.execSimpleQuery(q, cb);
};

Driver.prototype.valueToProperty = function (
    this: FxOrmDMLDriver.DMLDriver, value, property
) {
    var customType;

    switch (property.type) {
        case "point":
            if (typeof value === 'string') {
                value = safeParseJson(value, null);
            }
            break;
        case "date":
            if (util.isNumber(value) || util.isString(value))
                value = new Date(value);
            break;
        case "boolean":
            value = !!value;
            break;
        case "number":
            if (typeof value === 'string') {
                switch (value.trim()) {
                    case 'Infinity':
                    case '-Infinity':
                    case 'NaN':
                        value = Number(value);
                        break;
                    default: {
                        const v = parseFloat(value);
                        if (Number.isFinite(v)) {
                            value = v;
                        }
                    }
                }
            }
            break;
        case "integer":
            if (typeof value === 'string') {
                const v = parseInt(value, 10);

                if (Number.isFinite(v)) {
                    value = v;
                }
            }
            break;
        case "object":
            if (typeof value == "object" && !Buffer.isBuffer(value)) {
                break;
            }
            try {
                value = JSON.parse(value);
            } catch (e) {
                value = null;
            }
            break;
        case "binary": {
            if (value && value.type === 'Buffer' && Array.isArray(value.data)) {
                value = Buffer.from(value.data);
            }
            break;
        }
        default:
            customType = this.customTypes[property.type];

            if (customType && 'valueToProperty' in customType) {
                value = customType.valueToProperty!(value, property);
            }
    }
    return value;
};

Driver.prototype.propertyToValue = function (
    this: FxOrmDMLDriver.DMLDriver, value, property
) {
    var customType;

    switch (property.type) {
        case "point":
            if (value !== null && value !== undefined) {
                value = JSON.stringify(value);
            }
            break;
        case "object":
            if (value !== null) {
                if (!Buffer.isBuffer(value))
                    value = JSON.stringify(value);
            }
            break;
        case "date":
            if (util.isNumber(value) || util.isString(value))
                value = new Date(value);
            break;
        case "boolean":
            value = !!value;
            break;
        default:
            customType = this.customTypes[property.type];

            if (customType && 'propertyToValue' in customType) {
                value = customType.propertyToValue!(value, property);
            }
    }
    return value;
};

Object.defineProperty(Driver.prototype, "isSql", {
    value: true
});