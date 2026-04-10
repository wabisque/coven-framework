/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class RouteFallbackBuilder<TController extends new (...args: any[]) => any = any> extends RouteBuilder<any> {
    /**
     * @param {RouteAction<TController>} action
     */
    constructor(action: RouteAction<TController>);
    _priority: number;
    /**
     * @deprecated
     * @override
     * @param {string} name
     * @returns {this}
     */
    override name(name: string): this;
    /**
     * @deprecated
     * @override
     * @param {number} priority
     * @returns {this}
     */
    override priority(priority: number): this;
}
import { RouteBuilder } from '#routing';
import type { RouteAction } from '#~';
//# sourceMappingURL=RouteFallbackBuilder.d.ts.map