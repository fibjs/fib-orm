/**
 * Compile-only fixture for the bridge's declaration entry (`index.d.ts`).
 *
 * This file is never executed; `npm run check:bridge` only type-checks it.
 * It imports the package through its own name so the `exports` map and `types`
 * resolution are exercised the way a consumer's type checker sees them.
 */
import defaultOrm, {
	connect,
	connectSync,
	ORM,
	Property,
	settings,
} from 'fib-orm';
import * as fibOrm from 'fib-orm';

const connectFromDefault: typeof connect = defaultOrm.connect;
const connectSyncFromDefault: typeof connectSync = defaultOrm.connectSync;
const ormCtor: typeof ORM = defaultOrm.ORM;
const property: typeof Property = defaultOrm.Property;
const defaultSettings: typeof settings = defaultOrm.settings;
const namespaceConnect: typeof connect = fibOrm.default.connect;

// The default export must be the typed namespace, not `any`; if it were any,
// this @ts-expect-error would itself become an error.
// @ts-expect-error bridge must not invent exports on the default namespace
defaultOrm.__bridge_missing_export__;

export {
	connectFromDefault,
	connectSyncFromDefault,
	ormCtor,
	property,
	defaultSettings,
	namespaceConnect,
};
