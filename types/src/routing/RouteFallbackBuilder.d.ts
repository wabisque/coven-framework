/**
 * @template {Object} [TController = *]
 */
export default class RouteFallbackBuilder<TController extends Object = any> extends RouteBuilder<any> {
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
import RouteBuilder from '#routing/RouteBuilder.js';
import type { RouteAction } from '#~';
//# sourceMappingURL=RouteFallbackBuilder.d.ts.map