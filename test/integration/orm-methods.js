const { describe, it, before, after } = require('test');
const assert = require('assert');
const path = require('path');
var helper = require('../support/spec_helper');

describe("ORM methods", function () {
    var db = null;
    var Person = null;
    var Pet = null;

    before(function () {
        db = helper.connect();

        Person = db.define('orm_method_person', {
            name: String
        });
        Pet = db.define('orm_method_pet', {
            name: String
        });
        Person.hasMany('pets', Pet, {}, { reverse: null });

        helper.dropSync([Person, Pet], function () {
            Person.createSync({
                name: "John",
                pets: [{ name: "Deco" }]
            });
        });
    });

    after(function () {
        db.closeSync();
    });

    it("should load a model definition module", function (ctx, done) {
        db.load(path.resolve(__dirname, '../fixtures/orm-load-module.js'), function (err) {
            assert.notOk(err);
            assert.property(db.models, 'loaded_model');
            done();
        });
    });

    it("should use a plugin from a module path", function () {
        var definedModels = [];

        db.use(path.resolve(__dirname, '../fixtures/plugin-from-path.js'), {
            onDefine: function (model) {
                definedModels.push(model.name);
            }
        });

        db.define('orm_method_plugin_model', {
            name: String
        });

        assert.ok(definedModels.indexOf('orm_method_person') !== -1);
        assert.ok(definedModels.indexOf('orm_method_pet') !== -1);
        assert.ok(definedModels.indexOf('orm_method_plugin_model') !== -1);
    });

    it("should sync all models through the callback API", function (ctx, done) {
        db.sync(function (err) {
            assert.notOk(err);
            done();
        });
    });

    it("should clear a model through the callback API", function (ctx, done) {
        Person.clear(function (err) {
            assert.notOk(err);
            done();
        });
    });

    it("should expose model drop/sync callback APIs", function (ctx, done) {
        Person.sync(function (err) {
            assert.notOk(err);

            Person.drop(function (err) {
                assert.notOk(err);
                done();
            });
        });
    });

    it("should query a list of associations through findBySync", function () {
        Person.syncSync();
        Person.clearSync();
        Person.createSync({
            name: "John",
            pets: [{ name: "Deco" }]
        });

        var people = Person.findBySync([{
            association_name: 'pets',
            conditions: { name: 'Deco' }
        }], {});

        assert.isArray(people);
        assert.equal(people.length, 1);
        assert.equal(people[0].name, 'John');
    });

    it("should parse dotted query options in connection strings", function () {
        var { parseConnectionString } = require('../../src/db-driver/utils');

        var config = parseConnectionString(
            'sqlite:/tmp/orm-query.db?debug_sql=1&where.user_id=2&where.session_id=9'
        );
        assert.equal(config.query.debug_sql, '1');
        assert.deepEqual(config.query.where, {
            session_id: '9',
            user_id: '2'
        });

        var arrayConfig = parseConnectionString(
            'sqlite:/tmp/orm-query.db?where.ids=1,2'
        );
        assert.deepEqual(arrayConfig.query.where.ids, ['1', '2']);

        var nestedConfig = parseConnectionString(
            'sqlite:/tmp/orm-query.db?where.a.a=2&where.c.c=7,8'
        );
        assert.deepEqual(nestedConfig.query.where, {
            a: { a: '2' },
            c: { c: ['7', '8'] }
        });
    });

    it("should cast a serial query chain through the callback", function () {
        var result = null;

        db.queryParamCastserial(
            { run: function (cb) { cb(null, ['a']); } },
            { run: function (cb) { cb(null, ['b']); } }
        ).get(function (err, first, second) {
            assert.notOk(err);
            result = [first, second];
        });

        assert.deepEqual(result, [['a'], ['b']]);
    });

    it("should propagate errors from serial query chains", function () {
        var result = null;

        db.queryParamCastserial(
            { run: function (cb) { cb(new Error('serial failed')); } }
        ).get(function (err) {
            result = err;
        });

        assert.equal(result.message, 'serial failed');
    });

    it("should report unsupported drop/sync drivers", function () {
        var doDrop = db.driver.doDrop;
        var doSync = db.driver.doSync;

        try {
            db.driver.doDrop = undefined;
            assert.throws(function () {
                Person.dropSync();
            }, /does not support Model\.drop/);

            db.driver.doSync = undefined;
            assert.throws(function () {
                Person.syncSync();
            }, /does not support Model\.sync/);
        } finally {
            db.driver.doDrop = doDrop;
            db.driver.doSync = doSync;
        }
    });

    it("should reconnect when the driver supports it", function () {
        var reconnect = db.driver.reconnect;
        var called = 0;
        var gotError = null;
        var onError = function (err) {
            gotError = err;
        };

        try {
            db.settings.set('connection.reconnect', true);
            db.on('error', onError);
            db.driver.reconnect = function (cb) {
                called++;
                cb();
            };

            db.driver.db.eventor.emit('error', new Error('lost'));

            assert.equal(called, 1);
            assert.equal(gotError.message, 'lost');
        } finally {
            db.driver.reconnect = reconnect;
            db.removeListener('error', onError);
            db.settings.set('connection.reconnect', false);
        }
    });

    it("should report a missing reconnect implementation", function () {
        var reconnect = db.driver.reconnect;
        var gotError = null;
        var onError = function (err) {
            gotError = err;
        };

        try {
            db.settings.set('connection.reconnect', true);
            db.driver.reconnect = undefined;
            db.on('error', onError);

            db.driver.db.eventor.emit('error', new Error('lost'));

            assert.ok(gotError);
            assert.equal(gotError.literalCode, 'CONNECTION_LOST');
        } finally {
            db.driver.reconnect = reconnect;
            db.removeListener('error', onError);
            db.settings.set('connection.reconnect', false);
        }
    });

    it("should not emit reconnect errors without listeners", function () {
        var reconnect = db.driver.reconnect;

        try {
            db.settings.set('connection.reconnect', true);
            db.driver.reconnect = function (cb) { cb(); };

            assert.doesNotThrow(function () {
                db.driver.db.eventor.emit('error', new Error('lost'));
            });
        } finally {
            db.driver.reconnect = reconnect;
            db.settings.set('connection.reconnect', false);
        }
    });

    it("should throw when a plugin module cannot be loaded", function () {
        assert.throws(function () {
            db.use(path.resolve(__dirname, '../fixtures/not-exists-plugin.js'));
        });
    });

    it("should report a load module error through the callback", function (ctx, done) {
        db.load(path.resolve(__dirname, '../fixtures/not-exists-load.js'), function (err) {
            assert.ok(err);
            done();
        });
    });

    it("should normalize DM lowercase default values", function () {
        var { Transformers } = require('../../src/orm-property');
        var result = Transformers.dm.rawToProperty({
            DATA_TYPE: 'INTEGER',
            data_default: '5'
        }, {});

        assert.equal(result.property.defaultValue, '5');
    });

    it("should drop all models through the callback API", function (ctx, done) {
        db.drop(function (err) {
            assert.notOk(err);
            done();
        });
    });
});
