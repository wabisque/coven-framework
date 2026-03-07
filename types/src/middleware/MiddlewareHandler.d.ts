/**
 * @import { MiddlewareUsable } from '#~';
 */
export default class MiddlewareHandler {
    /**
     * @private
     * @readonly
     * @type {MiddlewareUsable[]}
     */
    private readonly _globals;
    /**
     * @private
     * @readonly
     * @type {Record<string, MiddlewareUsable[]>}
     */
    private readonly _groups;
    /**
     * @param {string} name
     * @param  {[middleware: MiddlewareUsable, ...others: MiddlewareUsable[]]} middleware
     * @returns {void}
     */
    group(name: string, middleware: MiddlewareUsable, ...others: MiddlewareUsable[]): void;
    /**
     * @readonly
     * @returns {MiddlewareUsable[]}
     */
    readonly middleware(): MiddlewareUsable[];
    /**
     * @param {string} name
     * @returns {MiddlewareUsable[]}
     */
    resolve(name: string): MiddlewareUsable[];
    /**
     * @param  {[middlware: MiddlewareUsable, ...others: MiddlewareUsable[]]} middleware
     * @returns {void}
     */
    use(middlware: MiddlewareUsable, ...others: MiddlewareUsable[]): void;
}
import type { MiddlewareUsable } from '#~';
//# sourceMappingURL=MiddlewareHandler.d.ts.map