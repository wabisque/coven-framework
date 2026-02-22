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
     * @returns {void}
     */
    pop(): void;
    /**
     * @param {RouteGroup} group
     * @returns {void}
     */
    push(group: RouteGroup): void;
}
import type { MiddlewareAssignable } from '#~/index.js';
import type { RouteGroup } from '#~/index.js';
//# sourceMappingURL=RouterContext.d.ts.map