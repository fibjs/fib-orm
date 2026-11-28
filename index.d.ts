/**
 * Type declarations for fib-orm's package entry.
 *
 * Runtime entry is `index.js` (the CJS bridge over `src/orm/index.ts`); this
 * file restores the default export for `import orm from 'fib-orm'` while
 * keeping every named export/types from the TS source.
 */
import * as orm from './src/orm/index';

export * from './src/orm/index';
export default orm;
