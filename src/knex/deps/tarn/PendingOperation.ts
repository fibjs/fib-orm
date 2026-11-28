import { TimeoutError } from './TimeoutError';
import { defer } from './utils';
import type { Deferred } from './utils';

export class PendingOperation<T> {
    protected timeoutMillis: number;
    possibleTimeoutCause: Error | null = null;
    promise: Promise<T>;
    isRejected = false;
    protected deferred: Deferred<T>;

    constructor(timeoutMillis: number) {
        this.timeoutMillis = timeoutMillis;
        this.deferred = defer<T>();
        this.promise = timeout(this.deferred.promise, timeoutMillis).catch((err: Error) => {
            if (err instanceof TimeoutError) {
                if (this.possibleTimeoutCause) {
                    err = new TimeoutError(this.possibleTimeoutCause.message);
                } else {
                    err = new TimeoutError('operation timed out for an unknown reason');
                }
            }

            this.isRejected = true;
            return Promise.reject(err);
        });
    }

    abort(): void {
        this.reject(new Error('aborted'));
    }

    reject(err: Error): void {
        this.deferred.reject(err);
    }

    resolve(value: T): void {
        this.deferred.resolve(value);
    }
}

function timeout<T>(promise: Promise<T>, time: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timeoutHandle = setTimeout(() => reject(new TimeoutError()), time);

        promise
            .then(result => {
                clearTimeout(timeoutHandle);
                resolve(result);
            })
            .catch(err => {
                clearTimeout(timeoutHandle);
                reject(err);
            });
    });
}
