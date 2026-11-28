const { describe, it, before, after } = require('test');
const assert = require('assert');
var helper = require('../support/spec_helper');
var ORM = require('../../');

describe("ORM.singleton", function () {
    var db = null;
    var Person = null;
    var Pet = null;
    var John = null;
    var Jane = null;
    var Cat = null;

    before(function () {
        db = helper.connect();

        Person = db.define('singleton_person', {
            name: String
        }, {
            identityCache: true
        });
        Pet = db.define('singleton_pet', {
            name: String
        }, {
            identityCache: true
        });

        helper.dropSync([Person, Pet], function () {
            John = Person.createSync({ name: "John" });
            Jane = Person.createSync({ name: "Jane" });
            Cat = Pet.createSync({ name: "Cat" });
        });
    });

    after(function () {
        db.closeSync();
    });

    it("should clear only the requested cached instance", function () {
        var john1 = Person.getSync(John.id);
        var jane1 = Person.getSync(Jane.id);
        var cat1 = Pet.getSync(Cat.id);

        ORM.singleton.clear(john1.__singleton_uid());

        assert.notEqual(Person.getSync(John.id), john1);
        assert.equal(Person.getSync(Jane.id), jane1);
        assert.equal(Pet.getSync(Cat.id), cat1);
    });

    it("should clear one instance through modelClear", function () {
        var john1 = Person.getSync(John.id);
        var jane1 = Person.getSync(Jane.id);

        ORM.singleton.modelClear(Person, jane1.__singleton_uid());

        assert.equal(Person.getSync(John.id), john1);
        assert.notEqual(Person.getSync(Jane.id), jane1);
    });

    it("should clear all instances of one model only", function () {
        var john1 = Person.getSync(John.id);
        var jane1 = Person.getSync(Jane.id);
        var cat1 = Pet.getSync(Cat.id);

        ORM.singleton.modelClear(Person);

        assert.notEqual(Person.getSync(John.id), john1);
        assert.notEqual(Person.getSync(Jane.id), jane1);
        assert.equal(Pet.getSync(Cat.id), cat1);
    });

    it("should get a cached instance through singleton.get", function () {
        var john1 = Person.getSync(John.id);
        var fetched = ORM.singleton.get(john1.__singleton_uid(), {}, function () {
            throw new Error("should not refetch");
        });

        assert.equal(fetched, john1);
    });
});
