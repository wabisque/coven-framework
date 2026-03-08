/**
 * @returns {Request}
 */
export function getContext(): Request;
/**
 * @template {(...args: *[]) => *} [TCallable = *]
 *
 * @param {Request} request
 * @param {TCallable} callback
 * @param {Parameters<TCallable>} args
 * @return {Promise<ReturnType<TCallable>>}
 */
export function runInContext<TCallable extends (...args: any[]) => any = any>(request: Request, callback: TCallable, ...args: Parameters<TCallable>): Promise<ReturnType<TCallable>>;
import type { Request } from '#core';
//# sourceMappingURL=context.d.ts.map