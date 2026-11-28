const { describe, it, before, after } = require('test');
const assert = require('assert');

const Driver = require('../../../src/db-driver').Driver.getDriver('kingbase');
const common = require('../../common');

// The live test only runs when the suite is explicitly pointed at KingbaseES.
const protocol = (process.env.ORM_PROTOCOL || '').toLowerCase();
if (protocol === 'kingbase' || protocol === 'kb') {
    describe("KingbaseES", function () {
        var driver;
        var connStr = common.getConnectionString();

        before(() => {
            driver = Driver.create(connStr);
            driver.open();
        });

        after(() => {
            if (driver) driver.close();
        });

        it("reports the psql driver type and keeps the kingbase scheme", () => {
            assert.equal(driver.type, 'psql');
            assert.ok(driver.uri.startsWith('kingbase://'), driver.uri);
        });

        it("executes SQL and transactions", () => {
            driver.execute('DROP TABLE IF EXISTS db_driver_kingbase_probe');
            driver.execute('CREATE TABLE db_driver_kingbase_probe (id SERIAL PRIMARY KEY, name VARCHAR(32))');

            driver.begin();
            driver.execute("INSERT INTO db_driver_kingbase_probe(name) VALUES('rolled back')");
            driver.rollback();
            assert.equal(driver.execute('SELECT count(*) AS c FROM db_driver_kingbase_probe')[0].c, 0);

            driver.begin();
            driver.execute("INSERT INTO db_driver_kingbase_probe(name) VALUES('kept')");
            driver.commit();
            assert.equal(driver.execute('SELECT count(*) AS c FROM db_driver_kingbase_probe')[0].c, 1);

            driver.execute('DROP TABLE db_driver_kingbase_probe');
        });
    });
}
