import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const db = require('db');
import type { FxDbDriverNS } from '../Typo';
import type { FxOrmCoreCallbackNS } from '../../orm-core/index';
import { SQLDriver } from "./base.class";
import { logDebugSQL } from '../utils';

export default class SQLiteDriver extends SQLDriver<Class_SQLite> implements FxDbDriverNS.SQLDriver {
    constructor (conn: FxDbDriverNS.ConnectionInputArgs | string) {
        super(conn);

    }
    
    open (): Class_SQLite { return super.open() }

    close (): void {
        if (this.connection) this.connection.close()
    }
    ping (): void { return }
    begin (): void { return this.connection.begin() }
    commit (): void { return this.connection.commit() }
    trans<T = any> (cb: FxOrmCoreCallbackNS.ExecutionCallback<T>): boolean { return this.connection.trans((conn: any) => cb(null, conn)); }
    rollback (): void { return this.connection.rollback() }

    getConnection (): Class_SQLite { return db.openSQLite(this.uri) }

    dbExists(_dbname: string): boolean {
        // return this.execute(`SELECT name FROM sqlite_master WHERE type='table' AND name='${dbname}'`).length > 0;
        return true;
    }

    execute<T = any> (sql: string): T {
        if (this.extend_config.debug_sql) {
            logDebugSQL('sqlite', sql);
        }

        if (!this.connection) this.open()
        return this.connection.execute(sql) as any;
    }
}