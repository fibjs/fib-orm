export type PromiseInspectionArgs<T> =
    | { value: T; error?: Error }
    | { value?: T; error: Error };

export class PromiseInspection<T> {
    _value: T | void;
    _error: Error | void;

    constructor(args: PromiseInspectionArgs<T>) {
        this._value = args.value;
        this._error = args.error;
    }

    value(): T | void {
        return this._value;
    }

    reason(): Error | void {
        return this._error;
    }

    isRejected(): boolean {
        return !!this._error;
    }

    isFulfilled(): boolean {
        return !!this._value;
    }
}
