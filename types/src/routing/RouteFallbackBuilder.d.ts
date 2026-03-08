/**
 * @template {new (...args: *[]) => *} [TController = *]
 */
export default class RouteFallbackBuilder<TController extends new (...args: any[]) => any = any> extends RouteBuilder<any> {
    /**
     * @param {RouteAction<TController>} action
     */
    constructor(action: RouteAction<TController>);
    /**
     * @override
     * @param {string} name
     * @returns {this}
     */
    override name(name: string): this;
}
import { RouteBuilder } from '#routing';
import type { RouteAction } from '#~';
//# sourceMappingURL=RouteFallbackBuilder.d.ts.map