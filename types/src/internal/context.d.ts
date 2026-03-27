/**
 * @returns {Request}
 */
export function getRequest(): Request;
/**
 * @returns {ServerResponse}
 */
export function getTransport(): ServerResponse;
/**
 * @template {(...args: *[]) => *} [TCallable = *]
 *
 * @param {RequestContext} context
 * @param {TCallable} callback
 * @param {Parameters<TCallable>} args
 * @return {ReturnType<TCallable>}
 */
export function runInContext<TCallable extends (...args: any[]) => any = any>(context: RequestContext, callback: TCallable, ...args: Parameters<TCallable>): ReturnType<TCallable>;
import type { Request } from '#request';
import type { ServerResponse } from 'node:http';
import type { RequestContext } from '#~';
//# sourceMappingURL=context.d.ts.map