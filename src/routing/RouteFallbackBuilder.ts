import type { RouteAction } from '#!';
import { RouteBuilder } from '#routing';

export default class RouteFallbackBuilder<TController extends new (...args: any[]) => any = any> extends RouteBuilder<TController> {
  constructor(action: RouteAction<TController>) {
    super('*', '', action);

    this.iPriority = -1;
  }

  override name(): this {
    throw new TypeError('Fallback routes cannot be named.');
  }

  override priority(): this {
    throw new TypeError('Fallback routes cannot be prioritized.');
  }
}
