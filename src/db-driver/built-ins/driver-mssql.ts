import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const db = require('db');
import type { FxDbDriverNS } from '../Typo';
import type { FxOrmCoreCallbackNS } from '../../orm-core/index';
import { SQLDriver } from "./base.class";
import { logDebugSQL } from '../utils';

function escapeIdentifier(name: string) {
    return `[${String(name).replace(/]/g, ']]')}]`;
}

function escapeLiteral(value: string) {
    return `'${String(value).replace(/'/g, "''")}'`;
}

export default class MSSQLDriver extends SQLDriver<Class_DbConnection> implements FxDbDriverNS.SQLDriver {
    constructor (conn: FxDbDriverNS.ConnectionInputArgs | string) {
        super(conn);

    }

    switchDb (targetDb: string) {
        this.execute(`USE ${escapeIdentifier(targetDb)}`);
        this.currentDb = targetDb;
    }

    open (): Class_DbConnection { return super.open() }
    close (): void {
        if (this.connection) this.connection.close()
    }
    ping (): void {
        this.execute('SELECT 1');
    }
    begin (): void { return this.connection.begin() }
    commit (): void { return this.connection.commit() }
    trans<T = any> (cb: FxOrmCoreCallbackNS.ExecutionCallback<T>): boolean { return this.connection.trans((conn: any) => cb(null, conn)); }
    rollback (): void { return this.connection.rollback() }

    getConnection (): Class_DbConnection { return db.openMSSQL(this.uri) }

    dbExists (dbname: string): boolean {
        return this.execute(
            `SELECT name FROM sys.databases WHERE name = ${escapeLiteral(dbname)}`
        ).length > 0;
    }

    execute<T = any> (sql: string): T {
        if (this.extend_config.debug_sql) {
            logDebugSQL('mssql', sql);
        }

        if (!this.connection) this.open()
        try {
            return this.connection.execute(sql) as any;
        } catch (e) {
            const err = e as any;
            if (err && typeof err.message === 'string' && !err.message.includes('SQL:')) {
                err.message += `\nSQL: ${sql}`;
            }
            if (err && !err.sql) {
                err.sql = sql;
            }
            throw err;
        }
    }
}