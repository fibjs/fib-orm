import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const util = require('util');

import * as Utilities from './Utilities';
import type { FxOrmHook } from './Typo/hook';
import type { FxOrmError } from './Typo/Error';

/**
 * support hook style function
 * 
 * function (success: boolean) {}
 */
export const trigger: FxOrmHook.HookTrigger<any, any> = function () {
	const restArgs = Array.prototype.slice.apply(arguments);
	const instance = restArgs.shift();
	const hookHandlr = restArgs.shift();

	const handlers = Array.from(Utilities.arraify(hookHandlr))

	handlers.forEach(handler => {
		if (typeof handler === "function")
			handler.apply(instance, restArgs);
	})
};

const waitHooks = function (self: any, hooksHandlers: FxOrmHook.HookActionCallback[], next: FxOrmHook.HookActionNextor, payload?: any) {
	const list = payload ? [payload] : []
	hooksHandlers = Array.from(hooksHandlers);
	
	const nextHook = function (): any {
		if (hooksHandlers.length === 0) {
			return next.call(null as any);
		}

		const waitHandler = function (err: FxOrmError.ExtendedError): any {
			if (err)
				return next.call(null as any, err);

			return nextHook();
		}
		;(wait as any).apply(null, [self, hooksHandlers.shift(), waitHandler].concat(list));
	};

	return nextHook();
};

/**
 * support hook style function
 * 
 * function (next: Function) {}
 */
export const wait: FxOrmHook.HookWait = function () {
	const restArgs = Array.prototype.slice.apply(arguments);
	const instance = restArgs.shift();
	const hookHandlr = restArgs.shift();

	if (Array.isArray(hookHandlr))
		return (waitHooks as any).apply(null, [instance, hookHandlr].concat(restArgs));

	// put `next` callback after and other rest Aras
	const next = restArgs.shift();
	restArgs.push(next);

	/**
	 * undefined hook handler
	 */
	if (typeof hookHandlr !== "function")
		return next();

	/**
	 * cases:
	 * 1. non has-many with extra, hookHandlr is `()` style hook, restArgs.length = 1
	 * 2. has-many with extra, hookHandlr is `(extra)` style hook, restArgs.length = 2
	 */
	if (hookHandlr.length < restArgs.length) {
		const resp = hookHandlr.apply(instance, restArgs);
		const errWaitor = ifWaitToProcessPromiseHandler(resp);
		if (errWaitor) errWaitor.evt!.wait();

		return next();
	}
	
	const errWaitor = Utilities.getErrWaitor(true);
	/**
	 * `restArgs[restArgs.length - 1]`, or to say, `next` maybe called in another fiber,
	 * we should catch probabe error from it, and throw it in main fiber
	 */
	restArgs[restArgs.length - 1] = function () {
		const args = Array.prototype.slice.apply(arguments)
		errWaitor.err = Utilities.catchBlocking(() => next.apply(null, args)).error || null
		errWaitor.evt!.set();
	}
	
	hookHandlr.apply(instance, restArgs);
	errWaitor.evt!.wait();

	if (errWaitor.err)
		throw errWaitor.err;
};


function ifWaitToProcessPromiseHandler (
	resp: Promise<any>,
	errorWaitor?: FxOrmError.ErrorWaitor
): void | false | FxOrmError.ErrorWaitor {
	if (!util.isPromise(resp))
		return false;

	errorWaitor = Utilities.getErrWaitor(true)

	process.nextTick(() => {
		const syncFn = util.sync(() => resp, true)

		try {
			syncFn()
		} catch (err) {
			errorWaitor.err = err as FxOrmError.ExtendedError;
		}
		
		errorWaitor.evt!.set();
	})

	return errorWaitor;
}