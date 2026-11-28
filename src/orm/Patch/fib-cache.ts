import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fibCache = require('fib-cache');



export default fibCache;