import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Pool as TarnPool, TimeoutError as TarnTimeoutError } from './deps/tarn/tarn';
const require = createRequire(import.meta.url);
const vm = require('vm');
const path = require('path');
const uuid = require('uuid');
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const __root = path.resolve(__dirname, '../')

function patchMods (
    this: Box
) {
    this.add({
        'uuid': {
    		v4 () {
    			return uuid.snowflake();
    		}
        }
    })
}

export default class Box extends vm.SandBox {
    constructor () {
        const [ mods = {}, __require = function () {}, __global = undefined ] = Array.prototype.slice.apply(arguments)
        
        super({
            ...mods,
            'fs': require('fs'),
            'path': require('path'),
            'os': require('os'),
            'url': require('url'),
            'tty': require('tty'),
            'util': require('util'),
            'events': require('events'),
            'assert': require('assert'),
            'crypto': require('crypto'),
            'timers': require('timers'),
            'tarn': { Pool: TarnPool, TimeoutError: TarnTimeoutError },
        }, __require, __global)

        patchMods.call(this);
    }
}