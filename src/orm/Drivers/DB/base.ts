import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const events = require('events');
const EventEmitter = events.EventEmitter;

export default () => new EventEmitter();