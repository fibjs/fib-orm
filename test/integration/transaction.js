const { describe, it, before, after } = require('test');
const assert = require('assert');
var helper = require('../support/spec_helper');

describe("Transactions", function () {
    var db = null;
    var Person = null;

    before(function () {
        db = helper.connect();
        Person = db.define("person", {
            name: String
        });

        return helper.dropSync(Person);
    });

    after(function () {
        db.closeSync();
    });

    it("should roll back changes made after begin()", function () {
        var before = Person.countSync({});

        db.begin();
        Person.createSync({ name: "Rolled back" });
        db.rollback();

        assert.equal(Person.countSync({}), before);
    });

    it("should commit changes made before commit()", function () {
        var before = Person.countSync({});

        db.begin();
        Person.createSync({ name: "Committed" });
        db.commit();

        assert.equal(Person.countSync({}), before + 1);
    });

    it("should commit when the db.trans() callback succeeds", function () {
        var before = Person.countSync({});

        db.trans(function () {
            Person.createSync({ name: "Committed by trans" });
        });

        assert.equal(Person.countSync({}), before + 1);
    });

    it("should roll back and rethrow when the db.trans() callback throws", function () {
        var before = Person.countSync({});

        assert.throws(function () {
            db.trans(function () {
                Person.createSync({ name: "Rolled back by trans" });
                throw new Error("trans failed");
            });
        }, /trans failed/);

        assert.equal(Person.countSync({}), before);
    });
});
