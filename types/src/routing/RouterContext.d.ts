/**
 * @import { MiddlewareAssignable, RouteGroup } from '#~';
 */
export default class RouterContext {
    /**
     * @private
     * @readonly
     * @type {RouteGroup[]}
     */
    private readonly _stack;
    /**
     * @readonly
     * @type {MiddlewareAssignable[]}
     */
    readonly get middleware(): MiddlewareAssignable[];
    /**
     * @readonly
     * @type {string}
     */
    readonly get name(): string;
    /**
     * @readonly
     * @type {string}
     */
    readonly get prefix(): string;
    /**
     * @readonly
     * @returns {number}
     */
    readonly get priority(): number;
    /**
     * @returns {void}
     */
    pop(): void;
    /**
     * @param {RouteGroup} group
     * @returns {void}
     */
    push(group: RouteGroup): void;
}
import type { MiddlewareAssignable } from '#~';
import type { RouteGroup } from '#~';
//# sourceMappingURL=RouterContext.d.ts.map