const { describe, it, before, after } = require('test');
const assert = require('assert');
var helper = require('../support/spec_helper');
var ORM = require('../../');

describe("Event", function () {
    var db = null;
    var Person = null;

    var triggeredHooks = {};

    var checkHook = function (hook) {
        triggeredHooks[hook] = false;

        return function () {
            triggeredHooks[hook] = Date.now();
        };
    };

    var setup = function (hooks) {
        return function () {
            Person = db.define("person", {
                name: {
                    type: "text",
                    required: true
                }
            });

            return helper.dropSync(Person);
        };
    };

    before(function () {
        db = helper.connect();
    });

    after(function () {
        return db.closeSync();
    });

    describe("ready", function () {
        before(setup());

        it("should trigger after instance ready - pointless", function () {
            var triggered = false;
            var John = new Person({
                name: "John Doe"
            });

            var coroutine = require('coroutine');
            const evt = new coroutine.Event();
            John.on("ready", function () {
                triggered = true;
                evt.set();
            });
            assert.isFalse(triggered);

            evt.wait();
            assert.isTrue(triggered);
        });

        it("should trigger after instance ready - pointless", function () {
            var triggered = false;
            var John = new Person({
                name: "John Doe"
            });

            John.on("ready", function () {
                triggered = true;
            });
            assert.isFalse(triggered);

            process.nextTick(() => {
                assert.isTrue(triggered);
            });
        });
    });

    describe("save", function () {
        before(setup());

        it("should trigger when saving an instance", function () {
            var triggered = false;
            var John = new Person({
                name: "John Doe"
            });

            John.on("save", function () {
                triggered = true;
            });

            assert.isFalse(triggered);

            John.saveSync();
            assert.isTrue(triggered);
        });

        it("should trigger when saving an instance even if it fails", function () {
            var triggered = false;
            var John = new Person();

            John.on("save", function (err) {
                triggered = true;

                assert.isObject(err);
                assert.propertyVal(err, "msg", "required");
            });

            assert.isFalse(triggered);

            assert.throws(function () {
                John.saveSync();
            })

            assert.isTrue(triggered);
        });

        it("should be writable for mocking", function () {
            var triggered = false;
            var John = new Person();

            John.on = function (event, cb) {
                triggered = true;
            };
            assert.isFalse(triggered);

            John.on("mocked", function (err) {});
            assert.isTrue(triggered);
        });
    });

    describe("$on/$off", function () {
        before(setup());

        it("should reject invalid ievents handlers", function () {
            var BadEventPerson = db.define("bad_event_person", {
                name: String
            }, {
                ievents: {
                    save: true
                }
            });

            assert.throws(function () {
                new BadEventPerson({ name: "John Doe" });
            }, /INVALID_EVENT_HANDLER/);
        });

        it("should register valid ievents handlers", function () {
            var triggered = false;
            var GoodEventPerson = db.define("good_event_person", {
                name: String
            }, {
                ievents: {
                    save: function () {
                        triggered = true;
                    }
                }
            });

            helper.dropSync(GoodEventPerson);

            var person = new GoodEventPerson({ name: "John Doe" });
            person.saveSync();

            assert.isTrue(triggered);
        });
        it("should bind the instance and remove the exact listener", function () {
            var John = new Person({ name: "John Doe" });
            var calls = 0;
            var self = null;

            function listener () {
                calls++;
                self = this;
            }

            John.$on("custom", listener);
            John.$emit("custom");
            assert.equal(calls, 1);
            assert.equal(self, John);

            John.$off("custom", listener);
            John.$emit("custom");
            assert.equal(calls, 1);

            John.$on("custom", listener);
            John.$off("custom");
            John.$emit("custom");
            assert.equal(calls, 1);
        });

        it("should support the event map form", function () {
            var John = new Person({ name: "John Doe" });
            var a = 0;
            var b = 0;
            var listenerA = function () { a++; };
            var listenerB = function () { b++; };

            John.$on({ customA: listenerA, customB: listenerB });
            John.$emit("customA");
            John.$emit("customB");
            assert.equal(a, 1);
            assert.equal(b, 1);

            John.$off({ customA: listenerA, customB: listenerB });
            John.$emit("customA");
            John.$emit("customB");
            assert.equal(a, 1);
            assert.equal(b, 1);
        });
    });
});