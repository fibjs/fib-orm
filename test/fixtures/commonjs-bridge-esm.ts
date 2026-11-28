/**
 * ESM side of the CommonJS bridge health check.
 *
 * This file is loaded with require() from `test/integration/commonjs-bridge.js`,
 * so fibjs evaluates it as an ES module while the test runner stays CommonJS.
 * It only reports what the bridge resolved to; assertions live in the test.
 */
import defaultOrm, { connect, ORM, settings } from '../../index.js';
import * as ns from '../../index.js';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const cjs = require('../../');

export const probe = {
	defaultIsCjs: defaultOrm === cjs,
	namedConnectIsCjs: connect === cjs.connect,
	namedOrmIsCjs: ORM === cjs.ORM,
	namedSettingsIsCjs: settings === cjs.settings,
	namespaceDefaultIsCjs: ns.default === cjs,
	namespaceNamedKeysMatch:
		Object.keys(ns)
			.filter((key) => key !== 'default')
			.sort()
			.join(',') === Object.keys(cjs).sort().join(','),
};
