import { defer } from './utils';
import type { Deferred } from './utils';

export class Resource<T> {
    readonly timestamp: number;
    protected deferred: Deferred<void>;

    constructor(public resource: T) {
        this.resource = resource;
        this.timestamp = Date.now();
        this.deferred = defer<void>();
    }

    get promise(): Promise<void> {
        return this.deferred.promise;
    }

    resolve(): Resource<T> {
        this.deferred.resolve(undefined);
        return new Resource(this.resource);
    }
}
