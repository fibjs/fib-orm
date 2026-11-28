/**
 * Deep clone values used by properties and settings.
 *
 * fibjs' `util.clone` only clones one level, while lodash.clonedeep (which was
 * previously used here) preserved nested objects, arrays, dates, buffers and
 * circular references. This helper keeps those semantics without an external
 * dependency.
 */
export default function cloneDeep<T> (value: T, seen: WeakMap<object, any> = new WeakMap()): T {
    if (value === null || typeof value !== 'object')
        return value;

    if (value instanceof Date)
        return new Date(value.getTime()) as any;

    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value))
        return Buffer.from(value as any) as any;

    if (value instanceof RegExp) {
        const clone = new RegExp(value.source, value.flags);
        clone.lastIndex = value.lastIndex;
        return clone as any;
    }

    if (seen.has(value as object))
        return seen.get(value as object);

    if (Array.isArray(value)) {
        const clone: any[] = [];
        seen.set(value, clone);

        for (let i = 0; i < value.length; i++)
            clone[i] = cloneDeep(value[i], seen);

        return clone as any;
    }

    const clone = Object.create(Object.getPrototypeOf(value));
    seen.set(value as object, clone);

    for (const key of Object.keys(value as object))
        clone[key] = cloneDeep((value as any)[key], seen);

    return clone;
}
