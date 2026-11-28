/**
 * CommonJS bridge for fib-orm.
 *
 * `src/orm/index.ts` is an ESM TypeScript module with named exports only, so
 * `import orm from 'fib-orm'` (the shape used by existing consumers) fails
 * with "does not provide an export named 'default'". fibjs can load the TS
 * entry from CJS, so this bridge keeps the historical `module.exports`
 * namespace shape — same packaging idea as fib-flow's `lib/index.js`.
 *
 * Keep this a pass-through: the TS entry is a non-extensible module namespace,
 * so a `default` shim cannot be added here. fibjs synthesizes the default for
 * static imports of CJS modules; dynamic `import()` also returns a cached
 * wrapper whose `default` is module.exports.
 */
module.exports = require('./src/orm/index.ts');
