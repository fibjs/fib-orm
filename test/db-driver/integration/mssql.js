const { describe, it, before, after } = require('test');
const assert = require('assert');

const Driver = require('../../../src/db-driver').Driver.getDriver('mssql');
const common = require('../../common');

// The live test only runs when the suite is explicitly pointed at MSSQL.
const protocol = (process.env.ORM_PROTOCOL || '').toLowerCase();
if (protocol === 'mssql') {
    describe("MSSQL", function () {
        var driver;
        var connStr = common.getConnectionString();

        before(() => {
            driver = Driver.create(connStr);
            driver.open();
        });

        after(() => {
            if (driver) driver.close();
        });

        it("reports the mssql driver type and keeps the mssql scheme", () => {
            assert.equal(driver.type, 'mssql');
            assert.ok(driver.uri.startsWith('mssql://'), driver.uri);
        });

        it("executes SQL and transactions", () => {
            driver.execute('DROP TABLE IF EXISTS db_driver_mssql_probe');
            driver.execute('CREATE TABLE db_driver_mssql_probe (id INT IDENTITY(1,1) PRIMARY KEY, name NVARCHAR(32))');

            driver.begin();
            driver.execute("INSERT INTO db_driver_mssql_probe(name) VALUES('rolled back')");
            driver.rollback();
            assert.equal(driver.execute('SELECT count(*) AS c FROM db_driver_mssql_probe')[0].c, 0);

            driver.begin();
            driver.execute("INSERT INTO db_driver_mssql_probe(name) VALUES('kept')");
            driver.commit();
            assert.equal(driver.execute('SELECT count(*) AS c FROM db_driver_mssql_probe')[0].c, 1);

            driver.execute('DROP TABLE db_driver_mssql_probe');
        });
    });
}
