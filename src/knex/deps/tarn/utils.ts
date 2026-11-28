import { PromiseInspection } from './PromiseInspection';

export interface Deferred<T> {
    resolve: (val: T) => any;
    reject: (err: any) => any;
    promise: Promise<T>;
}

export function defer<T>(): Deferred<T> {
    let resolve!: (val: T) => any;
    let reject!: (err: any) => any;

    const promise = new Promise<T>((resolver, rejecter) => {
        resolve = resolver;
        reject = rejecter;
    });

    return {
        promise,
        resolve,
        reject
    };
}

export function now(): number {
    return Date.now();
}

export function duration(t1: number, t2: number): number {
    return Math.abs(t2 - t1);
}

export function checkOptionalTime(time?: number): boolean {
    if (typeof time === 'undefined') {
        return true;
    }

    return checkRequiredTime(time);
}

export function checkRequiredTime(time: number): boolean {
    return typeof time === 'number' && time === Math.round(time) && time > 0;
}

export function delay(millis: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, millis));
}

export function reflect<T>(promise: Promise<T>): Promise<PromiseInspection<T>> {
    return promise
        .then(value => new PromiseInspection<T>({ value }))
        .catch(error => new PromiseInspection<T>({ error }));
}

export function tryPromise<T>(cb: () => T | PromiseLike<T>): Promise<T> {
    try {
        const result = cb();
        return Promise.resolve(result);
    } catch (err) {
        return Promise.reject(err);
    }
}
