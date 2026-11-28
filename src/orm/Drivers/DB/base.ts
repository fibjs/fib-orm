import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const util = require('util');
const events = require('events');
const EventEmitter = events.EventEmitter;

export default () => new EventEmitter();