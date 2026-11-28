const { describe, it } = require('test');
const assert = require('assert');
const { wrapSubcommand } = require('../../src/cli/wrapSubcommand');

describe("fib-orm cli", () => {
    it("exposes the command wrapper", () => {
        assert.isFunction(wrapSubcommand);
    });
});
