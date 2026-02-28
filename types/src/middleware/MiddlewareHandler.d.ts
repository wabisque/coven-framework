/**
 * @import { MiddlewareUsable } from '#~/index.js';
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
     * @readonly
     * @type {MiddlewareUsable[]}
     */
    readonly get middleware(): MiddlewareUsable[];
    /**
     * @param {string} name
     * @param  {[middleware: MiddlewareUsable, ...others: MiddlewareUsable[]]} middleware
     * @returns {void}
     */
    group(name: string, middleware: MiddlewareUsable, ...others: MiddlewareUsable[]): void;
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
import type { MiddlewareUsable } from '#~/index.js';
//# sourceMappingURL=MiddlewareHandler.d.ts.map