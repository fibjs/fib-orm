/**
 * TypeScript port of tarn.js (MIT), vendored for knex's sandbox runtime.
 * Knex only requires `Pool`/`TimeoutError`; the implementation is kept
 * locally so `src` contains no JavaScript.
 */
export { Pool } from './Pool';
export { TimeoutError } from './TimeoutError';
