import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const url = require('url');
const assert = require('assert');
const coroutine = require('coroutine');
import * as Utils from '../utils';
import type { FxDbDriverNS } from '../Typo';
import type { FxOrmCoreCallbackNS } from '../../orm-core/index';

function getDriver (name: 'mysql'): typeof import('./driver-mysql').default
function getDriver (name: 'psql' | 'postgresql' | 'pg' | 'kingbase'): typeof import('./driver-postgresql').default
function getDriver (name: 'sqlite'): typeof import('./driver-sqlite').default
function getDriver (name: 'redis'): typeof import('./driver-redis').default
function getDriver (name: 'dm'): typeof import('./driver-dm').default
function getDriver (name: 'mssql'): typeof import('./driver-mssql').default
function getDriver (name: FxDbDriverNS.DriverType | string) {
    switch (name) {
        case 'dm':
            return require('./driver-dm').default
        case 'mssql':
            return require('./driver-mssql').default
        case 'mysql':
            return require('./driver-mysql').default
        case 'postgresql':
        case 'postgres':
        case 'pg':
        case 'psql':
        case 'kingbase':
            return require('./driver-postgresql').default
        case 'sqlite':
            return require('./driver-sqlite').default
        case 'redis':
            return require('./driver-redis').default
        default:
            if (name) {
                const type = Utils.filterDriverType(url.parse(name).protocol)
                if (type !== 'unknown')
                    return getDriver(type as any)
            }
            
            // throw new Error(`[feature] driver type ${name} is not supported`)
            return Driver;
    }
}

export declare namespace Driver {
    export type IConnTypeEnum = Class_DbConnection | Class_Redis;
    type IClass_PostgreSQL = Class_DbConnection;
    type IClass_MSSQL = Class_DbConnection;
    export type ISQLConn = IClass_PostgreSQL | IClass_MSSQL | Class_SQLite | Class_MySQL;

    export type ITypedDriver<T extends IConnTypeEnum = IConnTypeEnum> =
        T extends ISQLConn ? SQLDriver<T>
        : T extends Class_Redis ? import('./driver-redis').default
        : Driver<T>

    export type ISQLDriver = ITypedDriver<ISQLConn>
}

export class Driver<CONN_TYPE extends Driver.IConnTypeEnum = Driver.IConnTypeEnum> {
    static getDriver = getDriver;

	static create (input: FxDbDriverNS.ConnectionInputArgs | string) {
		const driver = Driver.getDriver(
			typeof input === 'object' ? input.protocol : input as any
		)

		return new driver(input);
	}

    /**
     * @descritpin there's a bug in fibjs <= 0.35.x, only string type `field` would be
     * used by `url.format`
     */
    static formatUrl (input: FxDbDriverNS.ConnectionInputArgs) {
        let protocol = input.protocol;
        // some user would like add // after valid protocol like `http:`, `mysql:`
        if (protocol?.endsWith('//')) protocol = protocol.slice(0, -2)

        return url.format({
            ...input,
            protocol,
            // there's a bug in fibjs <= 0.35.x, only string type `field` would be
            // used by `url.format`
            ...!!input.port && { port: input.port + '' }
        })
    }
	
	readonly uid!: string;
    get uri () {       
        const isSQLite = this.config.protocol === 'sqlite:';
        return Driver.formatUrl({
            ...this.config,
            ...this.type === 'psql' && {
                protocol: this.config.protocol === 'kingbase:' ? 'kingbase:' : 'psql:'
            },
            slashes: isSQLite ? false : this.config.slashes,
            query: isSQLite ? {} : this.config.query
        });
    }
	readonly config!: FxDbDriverNS.DBConnectionConfig;
	readonly extend_config: Record<string, any> & FxDbDriverNS.DriverBuiltInExtConfig = {
		debug: false
	};

	type: FxDbDriverNS.DriverType;

    connection!: CONN_TYPE;

	get isSql () {
		const p = this.config.protocol || ''

		return (
			(p === 'mysql:')
			|| (p === 'mssql:')
			|| (p === 'psql:')
            || (p === 'kingbase:')
            || (p === 'dm:')
			|| (p.startsWith('sqlite:'))
		)
	}
	get isCommand () {
		const p = this.config.protocol || ''

		return p === 'redis:'
	}

	constructor (
		options: FxDbDriverNS.ConnectionInputArgs | string
	) {
        // options would be replaced, `Utils.parseConnectionString` return a fresh object
		options = Utils.parseConnectionString( options )
		Object.defineProperty(this, 'config', { get () { return options } })
		assert.ok(!!this.config.protocol, '[driver.config] invalid protocol')
		
		// some db has no host
        switch (options.protocol) {
            default: break;
            case 'mysql:':
            case 'mssql:':
            case 'postgresql:':
            case 'kingbase:':
        	        case 'dm:':
		        assert.ok(!!this.config.host || !!this.config.hostname, '[driver.config] host or hostname required')
                break;
        } 

		this.type = Utils.filterDriverType(this.config.protocol);

		const extend_config = {} as Driver['extend_config']
		Object.defineProperty(this, 'extend_config', { get () { return extend_config } })

		extend_config.debug = Utils.castQueryStringToBoolean(options.query?.debug)

		Object.defineProperty(this, 'uid', { value: Utils.driverUUid(), writable: false, configurable: false })
	}

    /**
     * @description switch to another database, pointless for some databases such as sqlite
     * @param targetDb 
     */
    switchDb (targetDb: string): void {
        this.currentDb = targetDb;
    };


    /**
     * @description re open db connection
     */
	reopen () {
        try { this.close() } catch (error) {}
        return this.open()
    }


    /**
     * @description open db connection
     */
	open (): CONN_TYPE {
        return this.connection = this.getConnection()
    }


    /**
     * @description close db connection
     */
	close (): void {}


    /**
     * @description some db connection has `ping` method
     */
	ping (): void {}

    /**
     * @description get connection instance but don't change internal status
     */
    getConnection (): CONN_TYPE { throw new Error('[driver] getConnection is not implemented') }

    useTrans (callback: (conn_for_trans: CONN_TYPE) => any) {
        const conn = this.getConnection() as any;
        if (typeof conn.trans === 'function') {
            const waitor = {
                ev: new (coroutine.Event)(),
                result: <any>undefined
            }
            conn.trans(() => {
                waitor.result = callback(conn)
                waitor.ev.set()
            })
            waitor.ev.wait()

            return waitor.result
        } else {
            return callback(conn)
        }
    }

	[sync_method: string]: any
}

export class SQLDriver<CONN_TYPE extends Driver.IConnTypeEnum> extends Driver<CONN_TYPE> implements FxDbDriverNS.SQLDriver {
    constructor (opts: FxDbDriverNS.ConnectionInputArgs | string) {
        super(opts)
		const options = Utils.parseConnectionString(opts)

		this.extend_config.debug_sql = Utils.castQueryStringToBoolean(options.query?.debug_sql)
    }
    currentDb: FxDbDriverNS.SQLDriver['currentDb'] = null as any;

	/**
	 * @override
	 */
     dbExists(_dbname: string): boolean { return false };

	/**
	 * @override
	 */
	begin (): void {}

	/**
	 * @override
	 */
	commit (): void {}

	/**
	 * @override
	 */
	trans <T> (_cb: FxOrmCoreCallbackNS.ExecutionCallback<T>): boolean { return true; }

	/**
	 * @override
	 */
	rollback (): void {}

	/**
	 * @override
	 */
	execute<T> (_sql: string): T { return undefined as unknown as T }
}