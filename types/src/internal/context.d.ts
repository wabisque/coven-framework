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
declare namespace _default {
    export { getContext };
    export { runInContext };
}
export default _default;
import type Request from '#core/Request.js';
//# sourceMappingURL=context.d.ts.map