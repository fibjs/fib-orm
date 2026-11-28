import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const db = require('db');
import type { FxDbDriverNS } from '../Typo';
import type { FxOrmCoreCallbackNS } from '../../orm-core/index';
import { SQLDriver } from "./base.class";
import { logDebugSQL } from '../utils';

export default class MySQLDriver extends SQLDriver<Class_MySQL> implements FxDbDriverNS.SQLDriver {
    constructor (conn: FxDbDriverNS.ConnectionInputArgs | string) {
        super(conn);

    }

    switchDb (targetDb: string) {
        this.execute(`use \`${targetDb}\``);
        this.currentDb = targetDb;
    }
    
    open (): Class_MySQL { return super.open() }
    close (): void {
        if (this.connection) this.connection.close()
    }
    ping (): void { return }
    begin (): void { return this.connection.begin() }
    commit (): void { return this.connection.commit() }
    trans<T = any> (cb: FxOrmCoreCallbackNS.ExecutionCallback<T>): boolean { return this.connection.trans((conn: any) => cb(null, conn)); }
    rollback (): void { return this.connection.rollback() }

    getConnection (): Class_MySQL { return db.openMySQL(this.uri) }

    dbExists (dbname: string): boolean {
        return this.execute(`SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = '${dbname}'`).length > 0;
    }

    execute<T = any> (sql: string): T {
        if (this.extend_config.debug_sql) {
            logDebugSQL('mysql', sql);
        }

        if (!this.connection) this.open()
        return this.connection.execute(sql) as any;
    }
}