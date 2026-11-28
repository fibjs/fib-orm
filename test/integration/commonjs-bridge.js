const { describe, it } = require('test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const packageDir = path.resolve(__dirname, '../..');
const pkg = require(path.join(packageDir, 'package.json'));
const bridge = require('../..');
const direct = require('../../src/orm/index.ts');
const esmProbe = require('../fixtures/commonjs-bridge-esm.ts').probe;

/**
 * Public runtime surface of src/orm/index.ts. Update this list when a new
 * export is added intentionally; an unexpected key means the entry point the
 * bridge loads has changed shape.
 */
const EXPECTED_EXPORTS = [
	'ErrorCodes',
	'Helpers',
	'ORM',
	'Property',
	'Settings',
	'Text',
	'addAdapter',
	'between',
	'connect',
	'connectSync',
	'defineModel',
	'definePlugin',
	'enforce',
	'eq',
	'gt',
	'gte',
	'in',
	'like',
	'lt',
	'lte',
	'ne',
	'not_between',
	'not_in',
	'not_like',
	'settings',
	'singleton',
	'use',
	'validators',
].sort();

describe('CommonJS bridge', () => {
	describe('package entry', () => {
		it('routes main/types/exports through the bridge', () => {
			assert.strictEqual(pkg.main, 'index.js');
			assert.strictEqual(pkg.types, 'index.d.ts');
			assert.strictEqual(pkg.exports['.'], './index.js');
		});

		it('ships every file the bridge needs', () => {
			['index.js', 'index.d.ts', 'src'].forEach((entry) => {
				assert.ok(
					pkg.files.includes(entry),
					`package.json "files" must include ${entry}`
				);
			});

			['index.js', 'index.d.ts', 'src/orm/index.ts', 'src/cli/index.ts'].forEach((file) => {
				assert.ok(
					fs.exists(path.join(packageDir, file)),
					`${file} is referenced by the package entry but missing`
				);
			});
		});
	});

	describe('require()', () => {
		it('returns the TypeScript entry itself, not a copy', () => {
			assert.strictEqual(bridge, direct);
			assert.strictEqual(require('../../index.js'), bridge);
		});

		it('exports the documented namespace', () => {
			assert.deepStrictEqual(Object.keys(bridge).sort(), EXPECTED_EXPORTS);
			assert.strictEqual(
				'default' in bridge,
				false,
				'the CJS namespace must stay a pass-through'
			);

			['connect', 'connectSync', 'use', 'ORM', 'addAdapter', 'defineModel', 'definePlugin'].forEach(
				(name) => assert.isFunction(bridge[name], `${name} must be a function`)
			);
			['settings', 'Settings', 'singleton', 'validators', 'Helpers', 'Property', 'ErrorCodes'].forEach(
				(name) => assert.isObject(bridge[name], `${name} must be an object`)
			);
		});

		it('runs the real implementation, not a shape-only stub', () => {
			assert.throws(
				() => bridge.connectSync('unknown://bridge-health'),
				(err) => err && err.literalCode === 'NO_SUPPORT',
				'connectSync must reach the ORM implementation'
			);
		});
	});

	describe('ESM static imports', () => {
		it('binds the default import to module.exports', () => {
			assert.strictEqual(esmProbe.defaultIsCjs, true, 'default import must be the CJS exports object');
			assert.strictEqual(
				esmProbe.namespaceDefaultIsCjs,
				true,
				'import * as ns must expose the CJS exports object as default'
			);
		});

		it('binds named imports to the same values', () => {
			assert.strictEqual(esmProbe.namedConnectIsCjs, true);
			assert.strictEqual(esmProbe.namedOrmIsCjs, true);
			assert.strictEqual(esmProbe.namedSettingsIsCjs, true);
			assert.strictEqual(
				esmProbe.namespaceNamedKeysMatch,
				true,
				'named ESM exports must match the CJS namespace'
			);
		});
	});

	describe('ESM dynamic import()', () => {
		it('exposes module.exports as default', async () => {
			const first = await import('../../index.js');
			const second = await import('../../index.js');

			assert.strictEqual(
				'default' in first,
				true,
				'fibjs must synthesize default for CJS import(); upgrade to a runtime with the dynamic-import default fix'
			);
			assert.strictEqual(first.default, bridge);
			assert.strictEqual(first.connect, bridge.connect);
			assert.strictEqual(first.ORM, bridge.ORM);
			assert.deepStrictEqual(
				Object.keys(first)
					.filter((key) => key !== 'default')
					.sort(),
				EXPECTED_EXPORTS
			);
			assert.strictEqual(first, second, 'repeated import() must return the same namespace');
		});
	});
});
