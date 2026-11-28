export namespace FxOrmAdapter {
    export interface AddAdapatorFunction {
        (name: string, constructor: new (...args: any[]) => any): void
    }
}