const { describe, it, before, after } = require('test');
const assert = require('assert');
var DBDriver   = require("../../../src/db-driver").Driver;

describe("DBDriver", function () {
  describe("helpers", function () {
    it('#formatUrl', () => {
      var configs = [
        {
          protocol : "mysql:",
          hostname : "localhost",
          username : "root",
          port     : 3306,
          password : "",
          pathname : "/mydb",
          slashes: true
        },
        {
          protocol : "mysql://",
          hostname : "localhost",
          username : "root",
          port     : 3306,
          password : "",
          pathname : "/mydb",
          slashes: true
        }
      ];

      configs.forEach((config) => {
        assert.equal(
          DBDriver.formatUrl(config),
          "mysql://root@localhost:3306/mydb"
        )
      });
    })
  });

  describe("exports", function () {
    it("should expose Driver Class", function () {
      assert.exist(DBDriver)
      assert.isFunction(DBDriver);
      assert.isFunction(DBDriver.getDriver);

      assert.isFunction(DBDriver.getDriver('mysql'));
      assert.isFunction(DBDriver.getDriver('sqlite'));
      assert.isFunction(DBDriver.getDriver('postgresql'));
      assert.isFunction(DBDriver.getDriver('kingbase'));
      assert.isFunction(DBDriver.getDriver('mssql'));
      assert.isFunction(DBDriver.getDriver('redis'));

      assert.equal(DBDriver.getDriver('error'), DBDriver);
    });
  });

  describe("kingbase protocol", function () {
    it("is a SQL driver and keeps the kingbase scheme", function () {
      const driver = DBDriver.create('kingbase://user:@localhost:54321/db');

      assert.equal(driver.type, 'psql');
      assert.equal(driver.isSql, true);
      assert.ok(driver.uri.startsWith('kingbase://'), driver.uri);
    });
  });

  describe("#driver", function () {
    [
      [ 'mysql', 'mysql://user:@localhost:3306/db'     ],
      [ 'postgresql', 'psql://user:@localhost:5432/db'     ],
      [ 'kingbase', 'kingbase://user:@localhost:54321/db'     ],
      [ 'mssql', 'mssql://user:@localhost:1433/db'     ],
      [ 'sqlite', 'sqlite:test.db'                      ],
      [ 'redis', 'redis://localhost:6379/db'           ],
    ].forEach(function ([driverType, driverConnString]) {
      describe(`should expose ${driverType} driver`, function () {
        var driver = new (DBDriver.getDriver(driverType))(driverConnString);

        it(`driver ${driverType} exists`, () => {
          assert.exist(driver);
        });
        
        ;[
          'open',
          'close',
          'ping',
        ]
        .concat(
          driver.isSql ? [
            'switchDb',
            
            'begin',
            'commit',
            'rollback',
            'execute'
          ] : []
        ).concat(
          driver.isCommand ? [
            'command',
            'commands'
          ] : []
        )
        .forEach(driver_func => {
          it(`should be function: ${driver_func}`, () => {
            assert.isFunction(driver[driver_func])
          })
        })
      });
    });
  });
  describe("BaseClass", function () {
    ;[
      [
        '[sqlite] general',
        'sqlite:test-driver.db',
        {
          "protocol": "sqlite:",
          "slashes": false,
          "query": {},
          "database": "test-driver.db",
          "username": null,
          "password": null,
          "host": null,
          "hostname": null,
          "port": null,
          "href": "sqlite:test-driver.db",
          "pathname": "test-driver.db"
        },
        (driver) => {
          assert.deepEqual(driver.extend_config.debug, false)
        }
      ],
      [
        '[sqlite] query:debug',
        'sqlite:test-driver.db?debug=y',
        {
          "protocol": "sqlite:",
          "slashes": false,
          "query": {
            "debug": "y"
          },
          "database": "test-driver.db",
          "username": null,
          "password": null,
          "host": null,
          "hostname": null,
          "port": null,
          "href": "sqlite:test-driver.db?debug=y",
          "pathname": "test-driver.db"
        },
        (driver) => {
          assert.deepEqual(driver.extend_config.debug, true)
          assert.deepEqual(driver.uri, "sqlite:test-driver.db")
        }
      ],
      [
        '[mysql] full connection string',
        'mysql://root:123456@localhost:3306/test_tb',
        {
          "protocol": "mysql:",
          "slashes": true,
          "query": {
          },
          "database": "test_tb",
          "username": "root",
          "password": "123456",
          "host": "localhost:3306",
          "hostname": "localhost",
          "port": 3306,
          "href": "mysql://root:123456@localhost:3306/test_tb",
          "pathname": "/test_tb"
        },
        (driver) => {
          assert.deepEqual(driver.extend_config.debug, false)

          assert.deepEqual(driver.uri, "mysql://root:123456@localhost:3306/test_tb")
        }
      ],
      [
        '[psql] full connection string',
        'psql://postgres:123456@localhost:5432/test_tb',
        {
          "protocol": "psql:",
          "slashes": true,
          "query": {
          },
          "database": "test_tb",
          "username": "postgres",
          "password": "123456",
          "host": "localhost:5432",
          "hostname": "localhost",
          "port": 5432,
          "href": "psql://postgres:123456@localhost:5432/test_tb",
          "pathname": "/test_tb"
        },
        (driver) => {
          assert.deepEqual(driver.extend_config.debug, false)

          assert.deepEqual(driver.uri, "psql://postgres:123456@localhost:5432/test_tb")
        }
      ],
      [
        '[redis] general',
        'redis://127.0.0.1:6379',
        {
          "protocol": "redis:",
          "slashes": true,
          "query": {},
          "database": "",
          "username": null,
          "password": null,
          "host": "127.0.0.1:6379",
          "hostname": "127.0.0.1",
          "port": 6379,
          "href": "redis://127.0.0.1:6379",
          "pathname": null
        },
        (driver) => {
          assert.deepEqual(driver.extend_config.debug, false)
        }
      ],
    ].forEach(([ desc, conn, config, extra_check ]) => {
      it(`property: config -- ${desc}`, function () {
        var driver = new DBDriver(conn)

        assert.property(driver, 'config')

        assert.deepEqual(driver.config, config)

        if (extra_check)
          extra_check(driver);
      });
    })
  });

});