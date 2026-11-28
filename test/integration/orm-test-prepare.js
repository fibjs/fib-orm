const {describe, it, before} = require('test');
const assert = require('assert');

const sqlDDLSync = require('../../src/sql-ddl-sync');
const { Driver: DBDriver } = require("../../src/db-driver");
const common = require('../common')
const dbType = common.dbType()
const config   = common.getConfig();

describe('ORM Prepare', function () {
    function makeDriver () {
        config.slashes = true;
        const connStr = DBDriver.formatUrl({
            ...config,
            port: config.port,
            pathname: `/${config.database}`,
            slashes: true
        });
        return DBDriver.create(connStr);
    }
    before(() => {
        let dbdriver
        switch (dbType) {
            case 'mysql':
                dbdriver = makeDriver();
                dbdriver.execute(`CREATE DATABASE IF NOT EXISTS \`${config.database}\``);
                break;
            case 'postgresql':
            case 'kingbase':
                dbdriver = makeDriver();
                dbdriver.execute(`SELECT 'CREATE DATABASE ${config.database}' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${config.database}');`);
                break;
            case 'dm':
                dbdriver = makeDriver();
                try {
                    dbdriver.execute(`CREATE SCHEMA ${config.database}`);
                } catch (e) {}
                break;
            case 'mssql':
                // The CI connection points at the pre-created `test` database;
                // the suite drops and recreates its own tables there.
                break;
        }
    })

    it(`[orm-test-prepare] common.getConnectionString() is ${common.getConnectionString()}`, () => {

    });

    it('check database exited', () => {
        // TODO
    });
})
