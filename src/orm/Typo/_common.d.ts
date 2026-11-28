import type { FxOrmCoreError } from "../../orm-core/index"
import type { FxOrmCoreCallbackNS } from "../../orm-core/callback"

import type { FxOrmError } from "./Error";

export namespace FxOrmCommon {
    export type IdType = string | number
    export type Arraible<T> = T | T[]
    
    export type VoidCallback<T_RESULT = any, T_THIS = any> = FxOrmCoreCallbackNS.VoidCallback<T_RESULT, T_THIS>

    export type ExecutionCallback<T, T_RESULT = any, T_THIS = any> = FxOrmCoreCallbackNS.ExecutionCallback<T, T_RESULT, T_THIS>

    export type GenericCallback<T, T_RESULT = any, T_THIS = any> = FxOrmCoreCallbackNS.GenericCallback<T, T_RESULT, T_THIS>

    export interface NextCallback<ERR_T = string, T_RESULT = any, T_THIS = any> {
        (this: T_THIS, err?: ERR_T): T_RESULT
    }

    export interface SuccessCallback<T> {
        (result?: T): any
    }

    export interface ValidatorCallback {
        (errors: Error[]): void
    }

    export type Nilable<T> = null | T

    export interface ExposedResult<T = any> {
        error: FxOrmError.ExtendedError,
        result?: T
    }

    export interface SyncCallbackInputArags<T = any> {
        callback?: ExecutionCallback<T>,
        is_sync?: boolean
    }

    export interface ValueWaitor<T = any> {
        evt?: Class_Event,
        value: T
    }
}