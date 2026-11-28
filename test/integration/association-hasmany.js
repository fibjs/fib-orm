const { describe, it, before, after } = require('test');
const assert = require('assert');
var helper = require('../support/spec_helper');
var { lowerCaseColumn } = require('../support/_helpers');
var common = require('../common');

function assertModelInstanceWithHasMany(instance) {
    assert.property(instance, '__instRtd')
    assert.isObject(instance.__instRtd, 'one_associations')

    assert.isObject(instance.__instRtd, 'many_associations')
    assert.isObject(instance.__instRtd, 'extend_associations')

    assert.property(instance.__instRtd, 'association_properties')
    assert.property(instance.__instRtd, 'fieldToPropertyMap')

    assert.property(instance.__instRtd, 'associations')
}

describe("hasMany", function () {
    var db = null;
    var Person = null;
    var Pet = null;

    before(function () {
        db = helper.connect();
    });

    after(function () {
        db.closeSync();
    });

    describe("normal", function () {
        var setup = function (opts) {
            opts = opts || {};

            return function (ctx, done) {
                db.settings.set('instance.identityCache', false);

                Person = db.define('person', {
                    name: String,
                    surname: String,
                    age: Number
                });
                Pet = db.define('pet', {
                    name: String
                });
                Person.hasMany('pets', Pet, {}, {
                    reverse: opts.reversePets,
                    autoFetch: opts.autoFetchPets
                });
                Person.hasMany('friends', Person, {}, {});

                helper.dropSync([Person, Pet], function () {
                    Pet.createSync([{
                        name: "Cat"
                    }, {
                        name: "Dog"
                    }]);

                    /**
                     * @relationship
                     * 
                     * John --+---> Deco
                     *        '---> Mutt <----- Jane <---- Bob
                     *
                     * Justin
                     */
                    Person.createSync([{
                        name: "Bob",
                        surname: "Smith",
                        age: 30
                    }, {
                        name: "John",
                        surname: "Doe",
                        age: 20,
                        pets: [{
                            name: "Deco"
                        }, {
                            name: "Mutt"
                        }]
                    }, {
                        name: "Jane",
                        surname: "Doe",
                        age: 16
                    }, {
                        name: "Justin",
                        surname: "Dean",
                        age: 18
                    }]);

                    var Jane = Person.find({
                        name: "Jane"
                    }).firstSync();

                    var pets = Pet.findSync({
                        name: "Mutt"
                    });

                    Jane.addPetsSync(pets);
                    Jane.addFriendsSync(
                        Person.findSync({
                            name: "Bob",
                        })
                    );
                    done();
                });
            };
        };

        describe("getAccessor", function () {
            before(setup());

            it("should allow to specify order as string", function () {
                var people = Person.findSync({
                    name: "John"
                });

                var pets = people[0].getPetsSync("-name");

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 2);
                assert.equal(pets[0].model(), Pet);
                assert.equal(pets[0].name, "Mutt");
                assert.equal(pets[1].name, "Deco");
            });

            it("should return proper instance model", function () {
                var people = Person.findSync({
                    name: "John"
                });
                var pets = people[0].getPetsSync("-name");
                assert.equal(pets[0].model(), Pet);
            });

            it("should allow to specify order as Array", function () {
                var people = Person.findSync({
                    name: "John"
                });

                var pets = people[0].getPetsSync(["name", "Z"]);

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 2);
                assert.equal(pets[0].name, "Mutt");
                assert.equal(pets[1].name, "Deco");
            });

            it("should allow to specify a limit", function () {
                var John = Person.find({
                    name: "John"
                }).firstSync();

                var pets = John.getPetsSync(1);

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 1);
            });

            describe("should allow to specify conditions", function () {
                it("where", () => {
                    var John = Person.find({
                        name: "John"
                    }).firstSync();

                    var pets = John.getPetsSync({
                        name: "Mutt"
                    });

                    assert.ok(Array.isArray(pets));
                    assert.equal(pets.length, 1);
                    assert.equal(pets[0].name, "Mutt");
                });
                
                it("limit", () => {
                    var John = Person.find({
                        name: "John"
                    }).firstSync();

                    var pets = John.getPetsSync({
                    }, {
                        limit: 1
                    });

                    assert.ok(Array.isArray(pets));
                    assert.equal(pets.length, 1);
                    assert.equal(pets[0].name, "Deco");
                    
                    var pets = John.getPetsSync({
                    }, {
                        limit: 1,
                        order: '-name'
                    });

                    assert.ok(Array.isArray(pets));
                    assert.equal(pets.length, 1);
                    assert.equal(pets[0].name, "Mutt");
                });
                
                it("order", () => {
                    var John = Person.find({
                        name: "John"
                    }).firstSync();

                    var pets = John.getPetsSync({
                    }, {
                        order: '-name'
                    });

                    assert.ok(Array.isArray(pets));
                    assert.equal(pets.length, 2);
                    assert.equal(pets[0].name, "Mutt");
                    assert.equal(pets[1].name, "Deco");
                });
            });

            it("should return a chain if no callback defined", function () {
                var people = Person.findSync({
                    name: "John"
                });
                var chain = people[0].getPets({
                    name: "Mutt"
                });

                assert.isObject(chain);
                assert.isFunction(chain.find);
                assert.isFunction(chain.only);
                assert.isFunction(chain.limit);
                assert.isFunction(chain.order);
            });

            it("should allow chaining count()", function () {
                var people = Person.findSync({});

                var count = people[1].getPets().countSync();
                assert.strictEqual(count, 2);
                count = people[2].getPets().countSync();
                assert.strictEqual(count, 1);
                count = people[3].getPets().countSync();
                assert.strictEqual(count, 0);
            });
        });

        describe("hasAccessor", function () {
            before(setup());

            it("should return true if instance has associated item", function () {
                var pets = Pet.findSync({
                    name: "Mutt"
                });
                var Jane = Person.find({
                    name: "Jane"
                }).firstSync();
                var has_pets = Jane.hasPetsSync(pets[0]);
                assert.ok(has_pets);
            });

            it("should return true if not passing any instance and has associated items", function (ctx, done) {
                Person.find({ name: "Jane" }).first(function (err, Jane) {
                    assert.equal(err, null);

                    Jane.hasPets(function (err, has_pets) {
                        assert.equal(err, null);
                        assert.ok(has_pets);

                        return done();
                    });
                });
            });

            it("should return true if all passed instances are associated", function () {
                var pets = Pet.findSync({
                    name: ["Mutt", "Deco"]
                });
                var John = Person.find({
                    name: "John"
                }).firstSync();
                var has_pets = John.hasPetsSync(pets);
                assert.ok(has_pets);
            });

            it("should return false if any passed instances are not associated", function () {
                var pets = Pet.findSync();
                var Jane = Person.find({
                    name: "Jane"
                }).firstSync();
                var has_pets = Jane.hasPetsSync(pets);
                assert.notOk(has_pets);
            });

            it("should return true if join table has duplicate entries", function () {
                var pets = Pet.findSync({
                    name: ["Mutt", "Deco"]
                });

                assert.equal(pets.length, 2);

                var John = Person.find({
                    name: "John"
                }).firstSync();

                var hasPets = John.hasPetsSync(pets);

                assert.equal(hasPets, true);

                db.driver.execQuerySync(
                    "INSERT INTO person_pets (person_id, pets_id) VALUES (?,?), (?,?)", [John.id, pets[0].id, John.id, pets[1].id]);

                var hasPets = John.hasPetsSync(pets);
                assert.equal(hasPets, true);
            });
        });

        describe("chain hasAccessor/whereExists", function () {
            before(setup());

            it("should merge all ids passed to the chain hasAccessor", function () {
                var Jane = Person.find({ name: "Jane" }).firstSync();
                var Bob = Person.find({ name: "Bob" }).firstSync();
                var Cat = Pet.find({ name: "Cat" }).firstSync();

                Bob.addPetsSync(Cat);

                var pets = [
                    Pet.find({ name: "Deco" }).firstSync(),
                    Pet.find({ name: "Mutt" }).firstSync(),
                    Cat
                ];
                var people = Person.find().hasPets(pets).allSync();

                assert.deepEqual(
                    people.map(person => person.name).sort(),
                    ["Bob", "Jane", "John"]
                );
            });

            it("should accept an object descriptor in whereExists", function () {
                var Deco = Pet.find({ name: "Deco" }).firstSync();
                var people = Person.find().whereExists({
                    table: "person_pets",
                    link: ["person_id", "id"],
                    conditions: { pets_id: Deco.id }
                }).allSync();

                assert.equal(people.length, 1);
                assert.equal(people[0].name, "John");
            });

            it("should accept an array of descriptors in whereExists", function () {
                var Mutt = Pet.find({ name: "Mutt" }).firstSync();
                var people = Person.find().whereExists([{
                    table: "person_pets",
                    link: ["person_id", "id"],
                    conditions: { pets_id: Mutt.id }
                }]).allSync();

                assert.ok(people.length >= 1);
                assert.ok(people.some(person => person.name === "Jane"));
            });
        });

        describe("delAccessor", function () {
            before(setup());

            it("should remove specific associations if passed", function () {
                var pets = Pet.findSync({
                    name: "Mutt"
                });
                var people = Person.findSync({
                    name: "John"
                });

                people[0].removePetsSync(pets[0]);

                var pets = people[0].getPetsSync();

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 1);
                assert.equal(pets[0].name, "Deco");
            });

            it("should remove all associations if none passed", function () {
                var John = Person.find({
                    name: "John"
                }).firstSync();

                John.removePetsSync();

                var pets = John.getPetsSync();

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 0);
            });
        });

        describe("addAccessor", function () {
            before(setup());

            it("might add duplicates", function () {
                var pets = Pet.findSync({
                    name: "Mutt"
                });
                var people = Person.findSync({
                    name: "Jane"
                });

                people[0].addPetsSync(pets[0]);

                var pets = people[0].getPetsSync("name");

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 2);
                assert.equal(pets[0].name, "Mutt");
                assert.equal(pets[1].name, "Mutt");
            });

            it("should keep associations and add new ones", function () {
                var Deco = Pet.find({
                    name: "Deco"
                }).firstSync();
                var Jane = Person.find({
                    name: "Jane"
                }).firstSync();

                var janesPets = Jane.getPetsSync();

                var petsAtStart = janesPets.length;

                Jane.addPetsSync(Deco);

                var pets = Jane.getPetsSync("name");

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, petsAtStart + 1);
                assert.equal(pets[0].name, "Deco");
                assert.equal(pets[1].name, "Mutt");
            });

            it("should accept several arguments as associations", function () {
                var pets = Pet.findSync();
                var Justin = Person.find({
                    name: "Justin"
                }).firstSync();
                Justin.addPetsSync(pets[0], pets[1]);

                var pets = Justin.getPetsSync();

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 2);
            });

            it("should accept array as list of associations", function () {
                var pets = Pet.createSync([{
                    name: 'Ruff'
                }, {
                    name: 'Spotty'
                }]);
                var Justin = Person.find({
                    name: "Justin"
                }).firstSync();

                var justinsPets = Justin.getPetsSync();

                var petCount = justinsPets.length;

                Justin.addPetsSync(pets);

                justinsPets = Justin.getPetsSync();

                assert.ok(Array.isArray(justinsPets));
                assert.equal(justinsPets.length, petCount + 2);
            });

            it("should throw if no items passed", function () {
                var person = Person.oneSync();

                assert.throws(function () {
                    person.addPetsSync();
                });
            });
        });

        describe("setAccessor", function () {
            before(setup());

            it("should accept several arguments as associations", function () {
                var pets = Pet.findSync();
                var Justin = Person.find({
                    name: "Justin"
                }).firstSync();

                Justin.setPetsSync(pets[0], pets[1]);

                var pets = Justin.getPetsSync();

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 2);
            });

            it("should accept an array of associations", function () {
                var pets = Pet.findSync();
                var Justin = Person.find({
                    name: "Justin"
                }).firstSync();

                Justin.setPetsSync(pets);

                var all_pets = Justin.getPetsSync();

                assert.ok(Array.isArray(all_pets));
                assert.equal(all_pets.length, pets.length);
            });

            it("should remove all associations if an empty array is passed", function () {
                var Justin = Person.find({
                    name: "Justin"
                }).firstSync();
                var pets = Justin.getPetsSync();
                assert.equal(pets.length, 4);

                Justin.setPetsSync([]);
                var pets = Justin.getPetsSync();
                assert.equal(pets.length, 0);
            });

            it("clears current associations", function () {
                var pets = Pet.findSync({
                    name: "Deco"
                });
                var Deco = pets[0];

                var Jane = Person.find({
                    name: "Jane"
                }).firstSync();

                var pets = Jane.getPetsSync();

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 1);
                assert.equal(pets[0].name, "Mutt");

                Jane.setPetsSync(Deco);

                var pets = Jane.getPetsSync();

                assert.ok(Array.isArray(pets));
                assert.equal(pets.length, 1);
                assert.equal(pets[0].name, Deco.name);
            });
        });

        describe("findBy*()", function () {
            function assertion_people_for_findby (people) {
                assert.equal(people.length, 2);
                
                var Jane = people.find(person => person.name === "Jane")
                var JanePets = Jane.getPetsSync("-name");
                
                assert.ok(Array.isArray(JanePets));
                assert.equal(JanePets.length, 1);
                assert.equal(JanePets[0].model(), Pet);
                assert.equal(JanePets[0].name, "Mutt");
                
                var John = people.find(person => person.name === "John")
                var JohnPets = John.getPetsSync("-name");
                
                assert.ok(Array.isArray(JohnPets));
                assert.equal(JohnPets.length, 2);
                assert.equal(JohnPets[0].model(), Pet);
                assert.equal(JohnPets[0].name, "Mutt");
                assert.equal(JohnPets[1].name, "Deco");
            }

            function assertion_pets_for_findby (pets) {
                assert.equal(pets.length, 2);
                
                var Mutt = pets.find(pet => pet.name === "Mutt")
                var MuttOwners = Mutt.getOwnersSync("-name");
                
                assert.ok(Array.isArray(MuttOwners));
                assert.equal(MuttOwners.length, 2);
                assert.equal(MuttOwners[0].model(), Person);
                assert.equal(MuttOwners[0].name, "John");
                assert.equal(MuttOwners[1].name, "Jane");
                
                var Deco = pets.find(pet => pet.name === "Deco")
                var DecoOwners = Deco.getOwnersSync("-name");
                
                assert.ok(Array.isArray(DecoOwners));
                assert.equal(DecoOwners.length, 1);
                assert.equal(DecoOwners[0].model(), Person);
                assert.equal(DecoOwners[0].name, "John");
            }

            describe("findBy() - A hasMany B, with reverse", function () {
                before(setup({
                    reversePets: 'owners',
                    autoFetchPets: false
                }));

                it("could find A with `findByB()`", function (ctx, done) {
                    var John = Person.findByPets({ name: "Mutt" }, { order: 'name' }).lastSync();
                    var Jane = Person.findByPets({ name: "Mutt" }, { order: 'name' }).firstSync();
                    assertion_people_for_findby([John, Jane]);

                    var John = Person.findByPets({ name: "Mutt" }, {  }).firstSync();
                    var Jane = Person.findByPets({ name: "Mutt" }, {  }).lastSync();
                    assertion_people_for_findby([John, Jane]);

                    var personCount = Person.findByPets({ name: "Mutt" }, {  }).countSync();
                    assert.ok(personCount, 2);

                    ;[
                        'all',
                        'where',
                        'find',
                        // 'remove',
                        'run'
                    ].forEach(ichainFindKey => {
                        var people = Person.findByPets({ name: "Mutt" })[`${ichainFindKey}Sync`]();
                        assertion_people_for_findby(people);
                    });

                    var people = Person.findByPetsSync({ name: "Mutt" });
                    assertion_people_for_findby(people);

                    var people = Person.findBy('pets', { name: "Mutt" }).runSync();
                    assertion_people_for_findby(people);

                    // asynchronous version
                    Person.findByPets({ name: "Mutt" })
                        .run(function (err, people) {
                            assertion_people_for_findby(people);
                            done();
                        });
                });

                it("could find B with `findbyA()`", function (ctx, done) {
                    var Mutt = Pet.findByOwners({ name: "John" }, {
                        Owners_find_options: { order: 'name' }
                    }).lastSync();
                    var Deco = Pet.findByOwners({ name: "John" }, {
                        Owners_find_options: { order: 'name' }
                    }).firstSync();
                    assertion_pets_for_findby([Mutt, Deco]);

                    var Mutt = Pet.findByOwners({ name: "John" }, {  }).firstSync();
                    var Deco = Pet.findByOwners({ name: "John" }, {  }).lastSync();
                    assertion_pets_for_findby([Mutt, Deco]);

                    var personCount = Pet.findByOwners({ name: "John" }, {  }).countSync();
                    assert.ok(personCount, 2);

                    ;[
                        'all',
                        'where',
                        'find',
                        // 'remove',
                        'run'
                    ].forEach(ichainFindKey => {
                        var people = Pet.findByOwners({ name: "John" })[`${ichainFindKey}Sync`]();
                        assertion_pets_for_findby(people);
                    });

                    var pets = Pet.findByOwnersSync({ name: "John" });
                    assertion_pets_for_findby(pets);

                    var pets = Pet.findBy('owners', { name: "John" }).runSync();
                    assertion_pets_for_findby(pets);

                    // asynchronous version
                    Pet.findByOwners({ name: "John" })
                        .run(function (err, pets) {
                            assertion_pets_for_findby(pets);
                            done();
                        });
                });

                it("could find A with `findBy([...])`", function () {
                    /**
                     * View details in @relationship above
                     */
                    var Nil = Person.findBy(
                        [
                            {
                                association_name: 'pets',
                                conditions: { name: "Deco" }
                            },
                            {
                                association_name: 'friends',
                                conditions: { name: "Bob" }
                            }
                        ],
                        {},
                        {
                            order: '-name'
                        }
                    ).firstSync();
                    assert.ok(!Nil);

                    var John = Person.findBy(
                        [
                            {
                                association_name: 'pets',
                                conditions: { name: "Mutt" }
                            }
                        ],
                        {},
                        {
                            order: '-name'
                        }
                    ).firstSync();
                    var Jane = Person.findBy(
                        [
                            {
                                association_name: 'pets',
                                conditions: { name: "Mutt" }
                            },
                            {
                                association_name: 'friends',
                                conditions: { name: "Bob" }
                            }
                        ],
                        {},
                        {
                        }
                    ).firstSync();
                    assertion_people_for_findby([John, Jane]);
                });

                it("zero count", function () {
                    var personCount = Pet.findByOwners({ name: "Bob" }, {  }).countSync();
                    assert.equal(personCount, 0);
                })
            });

            describe("findBy() - A hasMany B, without reverse", function () {
                before(setup({
                    autoFetchPets: false
                }));

                it("could find A with `findByB()`", function (ctx, done) {
                    var John = Person.findByPets({ name: "Mutt" }, { order: 'name' }).lastSync();
                    var Jane = Person.findByPets({ name: "Mutt" }, { order: 'name' }).firstSync();
                    assertion_people_for_findby([John, Jane]);

                    var John = Person.findByPets({ name: "Mutt" }, {  }).firstSync();
                    var Jane = Person.findByPets({ name: "Mutt" }, {  }).lastSync();
                    assertion_people_for_findby([John, Jane]);

                    var personCount = Person.findByPets({ name: "Mutt" }, {  }).countSync();
                    assert.ok(personCount, 2);

                    ;[
                        'all',
                        'where',
                        'find',
                        // 'remove',
                        'run'
                    ].forEach(ichainFindKey => {
                        var people = Person.findByPets({ name: "Mutt" })[`${ichainFindKey}Sync`]();
                        assertion_people_for_findby(people);
                    });

                    var people = Person.findByPetsSync({ name: "Mutt" });
                    assertion_people_for_findby(people);

                    var people = Person.findBy('pets', { name: "Mutt" }).runSync();
                    assertion_people_for_findby(people);

                    // asynchronous version
                    Person.findByPets({ name: "Mutt" })
                        .run(function (err, people) {
                            assertion_people_for_findby(people);
                            done();
                        });
                });
            });
        });

        describe("with autoFetch turned on", function () {
            before(setup({
                autoFetchPets: true
            }));

            it("should fetch associations", function () {
                var John = Person.find({
                    name: "John"
                }).firstSync();

                assert.property(John, "pets");
                assert.ok(Array.isArray(John.pets));
                assert.equal(John.pets.length, 2);
            });

            it("should save existing", function () {
                Person.createSync({
                    name: 'Bishan'
                });
                var person = Person.oneSync({
                    name: 'Bishan'
                });
                person.surname = 'Dominar';
                person.saveSync();
            });

            it("should not auto save associations which were autofetched", function () {
                var pets = Pet.allSync();
                assert.equal(pets.length, 4);

                var paul = Person.createSync({
                    name: 'Paul'
                });

                var paul2 = Person.oneSync({
                    name: 'Paul'
                });

                assert.equal(paul2.pets.length, 0);

                paul.setPetsSync(pets);

                // reload paul to make sure we have 2 pets
                var paul = Person.oneSync({
                    name: 'Paul'
                });
                assert.equal(paul.pets.length, 4);

                // Saving paul2 should NOT auto save associations and hence delete
                // the associations we just created.
                paul2.saveSync();

                // let's check paul - pets should still be associated
                var paul = Person.oneSync({
                    name: 'Paul'
                });
                assert.equal(paul.pets.length, 4);
            });

            it("should save associations set by the user", function () {
                var john = Person.oneSync({
                    name: 'John'
                });

                assert.equal(john.pets.length, 2);

                john.pets = [];

                john.saveSync();

                // reload john to make sure pets were deleted
                var john = Person.oneSync({
                    name: 'John'
                });
                assert.equal(john.pets.length, 0);
            });

        });
    });

    describe("with non-standard keys", function () {
        var Email;
        var Account;

        var setup = function (opts) {
            Email = db.define('email', {
                text: {
                    type: 'text',
                    key: true,
                    required: true
                },
                bounced: Boolean
            });

            Account = db.define('account', {
                name: String
            });

            Account.hasMany('emails', Email, {}, {
                key: opts.key
            });

            helper.dropSync([Email, Account]);
        };

        it("should place ids in the right place", function () {
            setup({});
            var emails = Email.createSync([{
                bounced: true,
                text: 'a@test.com'
            }, {
                bounced: false,
                text: 'z@test.com'
            }]);

            var account = Account.createSync({
                name: "Stuff"
            });
            assertModelInstanceWithHasMany(account)

            account.addEmailsSync(emails[1]);

            var data = db.driver.execQuerySync("SELECT * FROM account_emails");

            assert.equal(data[0].account_id, 1);
            assert.equal(data[0].emails_text, 'z@test.com');
        });

        it("should generate correct tables", function () {
            setup({});

            var dbType = common.dbType();

            var sql;

            if (dbType == 'sqlite') {
                sql = "PRAGMA table_info(?)";
            } else if (dbType == 'dm') {
                sql = "SELECT COLUMN_NAME, DATA_TYPE FROM ALL_TAB_COLUMNS WHERE TABLE_NAME = UPPER(?) AND OWNER = USER ORDER BY COLUMN_ID";
            } else if (dbType == 'mssql') {
                sql = "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ? ORDER BY data_type";
            } else {
                sql = "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ? AND table_schema = ? ORDER BY data_type";
            }

            var params = ['account_emails', db.driver.config.database];
            if (dbType == 'sqlite' || dbType == 'dm' || dbType == 'mssql') {
                params = ['account_emails'];
            }

            var cols = db.driver.execQuerySync(sql, params);

            switch (dbType) {
                case 'sqlite':
                    assert.equal(cols[0].name, 'account_id');
                    assert.equal(cols[0].type, 'INTEGER');
                    assert.equal(cols[1].name, 'emails_text');
                    assert.equal(cols[1].type, 'TEXT');
                    break
                case 'mysql':
                    cols = cols.map((col) => lowerCaseColumn(col)); // support mysql 8.0+
                    assert.equal(cols[0].column_name, 'account_id');
                    assert.equal(cols[0].data_type, 'int');
                    assert.equal(cols[1].column_name, 'emails_text');
                    assert.equal(cols[1].data_type, 'varchar');
                    break
                case 'mssql':
                    cols = cols.map((col) => lowerCaseColumn(col));
                    assert.equal(cols[0].column_name, 'account_id');
                    assert.equal(cols[0].data_type, 'int');
                    assert.equal(cols[1].column_name, 'emails_text');
                    assert.ok(['nvarchar', 'varchar', 'text'].includes(String(cols[1].data_type).toLowerCase()));
                    break
                case 'dm': {
                    cols = cols.map((col) => lowerCaseColumn(col));
                    const byName = cols.reduce((acc, col) => {
                        const name = String(col.column_name || '').toLowerCase();
                        acc[name] = col;
                        return acc;
                    }, {});
                    assert.equal(String(byName.account_id.column_name).toLowerCase(), 'account_id');
                    assert.ok(['int', 'integer'].includes(String(byName.account_id.data_type).toLowerCase()));
                    assert.equal(String(byName.emails_text.column_name).toLowerCase(), 'emails_text');
                    assert.ok(['varchar', 'varchar2', 'text', 'clob'].includes(String(byName.emails_text.data_type).toLowerCase()));
                    break
                }
            }
        });

        it("should add a composite key to the join table if requested", function () {
            setup({
                key: true
            });

            var dbType = common.dbType();
            var sql;

            if (dbType == 'mysql') {
                var data = db.driver.execQuerySync("SHOW KEYS FROM ?? WHERE Key_name = ?", ['account_emails', 'PRIMARY']);

                assert.equal(data.length, 2);
                assert.equal(data[0].Column_name, 'account_id');
                assert.equal(data[0].Key_name, 'PRIMARY');
                assert.equal(data[1].Column_name, 'emails_text');
                assert.equal(data[1].Key_name, 'PRIMARY');
            } else if (dbType == 'mssql') {
                var data = db.driver.execQuerySync(
                    "SELECT c.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage c ON c.constraint_name = tc.constraint_name AND c.table_schema = tc.table_schema WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = ? ORDER BY c.ordinal_position",
                    ['account_emails']
                );
                assert.equal(data.length, 2);
                assert.equal(data[0].column_name, 'account_id');
                assert.equal(data[1].column_name, 'emails_text');
            } else if (dbType == 'sqlite') {
                var data = db.driver.execQuerySync("pragma table_info(??)", ['account_emails']);
                assert.equal(data.length, 2);
                assert.equal(data[0].name, 'account_id');
                assert.equal(data[0].pk, 1);
                assert.equal(data[1].name, 'emails_text');
                assert.equal(data[1].pk, 2);
            } else if (dbType == 'dm') {
                var data = db.driver.execQuerySync(
                    "SELECT col.COLUMN_NAME FROM ALL_CONSTRAINTS con JOIN ALL_CONS_COLUMNS col ON con.CONSTRAINT_NAME = col.CONSTRAINT_NAME AND con.OWNER = col.OWNER WHERE con.CONSTRAINT_TYPE = 'P' AND con.TABLE_NAME = UPPER(?) AND con.OWNER = USER ORDER BY col.COLUMN_NAME",
                    ['account_emails']
                );
                data = data.map((col) => lowerCaseColumn(col));
                const names = data.map(col => String(col.column_name).toLowerCase());
                assert.equal(data.length, 2);
                assert.ok(names.includes('account_id'));
                assert.ok(names.includes('emails_text'));
            }
        });
    });

    describe("accessors", function () {
        var Email;
        var Account;

        var setup = function (opts) {
            Email = db.define('email', {
                text: {
                    type: 'text',
                    key: true,
                    required: true
                },
                bounced: Boolean
            });

            Account = db.define('account', {
                name: String
            });

            Account.hasMany('emails', Email, {}, {
                mergeTable: 'custom_account_emails',
                mergeId: 'custom_accountid',
                mergeAssocId: 'custom_emailid',
                key: opts.key
            });

            helper.dropSync([Email, Account]);
        };

        it('should query association model data with getAccessor', function () {
            setup({})
            var emails = Email.createSync([{
                bounced: true,
                text: 'a@test.com'
            }, {
                bounced: false,
                text: 'z@test.com'
            }]);

            var account = Account.createSync({
                name: "Stuff"
            });
            account.addEmailsSync(emails);

            var assoc = account.__instRtd.many_associations.find(x => x.name === 'emails')

                ;['bounced', 'text'].forEach((field) => {
                    emails.forEach((email) => {
                        assert.equal(
                            email[field],
                            account[assoc['getAccessor']]()
                                .find({ [field]: email[field] })
                                .firstSync()[field]
                        )
                    })
                });
        })
    });
});