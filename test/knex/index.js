const { describe, it, before, after } = require('test');
const assert = require('assert');
run('./sqlite');
run('./mysql');
run('./postgresql');
