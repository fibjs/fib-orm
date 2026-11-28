#!/usr/bin/env fibjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const pkg = require('../../package.json')
const getCli = require('cac');
import cmdUpgrade from './commands/upgrade';
import cmdSpinner from './commands/spinner';
import cmdDDLFrom from './commands/ddlFrom';
import cmdDumpModel from './commands/dumpModel';
import cmdEscape from './commands/escape';

const cli = getCli('orm-cli');

cmdUpgrade(cli);
cmdSpinner(cli);
cmdDDLFrom(cli);
cmdDumpModel(cli);
cmdEscape(cli);

cli.help()
cli.version(pkg.version)

cli.parse()