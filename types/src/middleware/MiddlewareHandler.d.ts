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
     * @param  {[MiddlewareUsable, ...MiddlewareUsable[]]} middleware
     * @returns {void}
     */
    group(name: string, middleware_0: MiddlewareUsable, ...middleware: MiddlewareUsable[]): void;
    /**
     * @param {string} name
     * @returns {MiddlewareUsable[]}
     */
    resolve(name: string): MiddlewareUsable[];
    /**
     * @param  {[MiddlewareUsable, ...MiddlewareUsable[]]} middleware
     * @returns {void}
     */
    use(middleware_0: MiddlewareUsable, ...middleware: MiddlewareUsable[]): void;
}
import type { MiddlewareUsable } from '#~/index.js';
//# sourceMappingURL=MiddlewareHandler.d.ts.map