import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const querystring = require('querystring');

function setPropertyByPath (target: Record<string, any>, breadcrumbs: string | string[], value: any, splitor = '.') {
    if (typeof breadcrumbs === 'string')
        breadcrumbs = breadcrumbs.split(splitor);
    else if (!Array.isArray(breadcrumbs))
        return;

    const propName = breadcrumbs.shift()!;

    if (breadcrumbs.length === 0) {
        target[propName] = value;
        return;
    }

    if (typeof target[propName] !== 'object' || target[propName] === null)
        target[propName] = {};

    let currKey: string;
    let currObj = target[propName] = target[propName] || {};

    while (breadcrumbs.length > 0) {
        currKey = breadcrumbs.shift()!;
        currObj[currKey] = currObj[currKey] || {};

        if (breadcrumbs.length > 0) {
            currObj = currObj[currKey];
        } else if (currObj[currKey] !== value) {
            currObj[currKey] = value;
        }
    }
}

function transformStringValue (value: any, arrayFormat = 'comma') {
    if (arrayFormat === 'comma' && typeof value === 'string' && value.indexOf(',') > -1)
        return value.split(',');

    return value;
}

/**
 * Expand dotted query keys, e.g. `where.user_id=2` becomes
 * `{ where: { user_id: '2' } }`.
 *
 * fibjs' built-in `querystring.parse` already handles decoding, duplicate
 * keys and comma-free arrays, but it intentionally leaves dotted keys flat.
 * This helper only adds that missing expansion layer.
 */
export default function parseDotQueryKey (input: any, options: { arrayFormat?: string } = {}) {
    const { arrayFormat = 'comma' } = options;
    const target: Record<string, any> = {};

    if (!input)
        input = {};

    let parsed = input;
    if (typeof parsed === 'string')
        parsed = querystring.parse(parsed).toJSON();
    else if (typeof parsed !== 'object')
        return target;
    else if (typeof parsed.toJSON === 'function')
        parsed = parsed.toJSON();

    Object.keys(parsed).sort().forEach((key) => {
        const value = transformStringValue(parsed[key], arrayFormat);

        if (key.indexOf('.') > -1)
            setPropertyByPath(target, key, value);
        else
            target[key] = value;
    });

    return target;
}
