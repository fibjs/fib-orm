const { describe, it, before, after } = require('test');
const assert = require('assert');

const ORM = require('../..');

// A self-contained, current-style smoke suite used by fibjs' database CI.
// It deliberately avoids the legacy callback tests so a driver can be gated
// on the core contract: DDL sync, CRUD, aggregation, association and
// transactions.
const protocol = (process.env.ORM_PROTOCOL || '').toLowerCase();
const uri = process.env.ORM_URI;

if (!uri) {
    console.error('ORM_URI is required, for example:');
    console.error('  ORM_PROTOCOL=mssql ORM_URI="mssql://sa:password@localhost:1433/test" fibjs test/integration/db-smoke.js');
    process.exit(1);
}

describe(`DB support smoke (${protocol || 'unknown'})`, function () {
    let db = null;
    let Person = null;
    let Pet = null;

    const tablePerson = 'orm_smoke_person';
    const tablePet = 'orm_smoke_pet';

    before(() => {
        db = ORM.connect(uri);

        Person = db.define(tablePerson, {
            name: { type: 'text', required: true },
            age: { type: 'integer' },
            male: { type: 'boolean' },
            born: { type: 'date', time: true }
        }, {
            table: tablePerson
        });

        Pet = db.define(tablePet, {
            name: { type: 'text', required: true }
        }, {
            table: tablePet
        });

        Person.hasMany('pets', Pet, {}, { reverse: 'owner' });

        Person.dropSync();
        Pet.dropSync();
        Person.syncSync();
        Pet.syncSync();
    });

    after(() => {
        if (db) {
            try { Person.dropSync(); } catch (e) {}
            try { Pet.dropSync(); } catch (e) {}
            db.closeSync();
        }
    });

    it('reports the expected driver type', () => {
        const expected = {
            postgres: 'psql',
            postgresql: 'psql',
            psql: 'psql',
            kingbase: 'psql',
            kb: 'psql',
            sqlite: 'sqlite',
            mysql: 'mysql',
            mssql: 'mssql',
            dm: 'dm'
        }[protocol];

        assert.ok(expected, `unexpected ORM_PROTOCOL: ${protocol}`);
        assert.equal(db.driver.sqlDriver.type, expected);
    });

    it('creates rows and reads them back with their types', () => {
        const john = Person.createSync({
            name: 'John',
            age: 30,
            male: true,
            born: new Date('1990-01-02T03:04:05Z')
        });
        const jane = Person.createSync({
            name: 'Jane',
            age: 20,
            male: false,
            born: new Date('1995-06-07T08:09:10Z')
        });

        assert.ok(john.id !== undefined && john.id !== null, 'auto id is missing');
        assert.ok(jane.id !== undefined && jane.id !== null, 'auto id is missing');

        const found = Person.oneSync({ name: 'John' });
        assert.equal(found.name, 'John');
        assert.equal(found.age, 30);
        assert.strictEqual(found.male, true);
        assert.ok(found.born instanceof Date, 'date column was not converted to Date');
    });

    it('finds, counts, limits and aggregates', () => {
        assert.equal(Person.countSync({}), 2);
        assert.equal(Person.countSync({ age: db.comparators.gte(21) }), 1);

        assert.equal(Person.findSync({}, { limit: 1 }).length, 1);
        assert.equal(Person.findSync({}, { limit: 1, offset: 1 }).length, 1);

        const count = Person.aggregate().count('id').as('c').getSync();
        assert.equal(count[0], 2);

        const distinct = Person.aggregate().distinct('age').limit(1).getSync();
        assert.equal(distinct.length, 1);
    });

    it('updates and removes rows', () => {
        const john = Person.oneSync({ name: 'John' });
        john.age = 31;
        john.saveSync();

        assert.equal(Person.oneSync({ name: 'John' }).age, 31);

        const jane = Person.oneSync({ name: 'Jane' });
        jane.removeSync();

        assert.equal(Person.countSync({}), 1);
    });

    it('loads hasMany associations', () => {
        const john = Person.oneSync({ name: 'John' });
        const cat = Pet.createSync({ name: 'Cat' });
        const dog = Pet.createSync({ name: 'Dog' });

        john.addPetsSync([cat, dog]);

        const pets = Person.oneSync({ name: 'John' }).getPetsSync();
        assert.equal(pets.length, 2);
        assert.deepEqual(
            pets.map(pet => pet.name).sort(),
            ['Cat', 'Dog']
        );
    });

    it('commits and rolls back transactions', () => {
        const driver = db.driver.sqlDriver;
        const before = Person.countSync({});

        driver.begin();
        Person.createSync({ name: 'RolledBack', age: 1, male: true });
        driver.rollback();

        assert.equal(Person.countSync({}), before);

        driver.begin();
        Person.createSync({ name: 'Committed', age: 2, male: true });
        driver.commit();

        assert.equal(Person.countSync({}), before + 1);
    });

    it('reads back the generated table metadata', () => {
        const properties = db.driver.ddlSync.getCollectionPropertiesSync(
            db.driver.sqlDriver,
            tablePerson
        );

        assert.equal(properties.name.type, 'text');
        assert.equal(properties.age.type, 'integer');
        assert.equal(properties.male.type, 'boolean');
        assert.equal(properties.born.type, 'date');
    });

    it('clears the table', () => {
        Person.clearSync();
        Pet.clearSync();

        assert.equal(Person.countSync({}), 0);
        assert.equal(Pet.countSync({}), 0);
    });
});
