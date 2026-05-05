import type { HttpMethod, MiddlewareAssignable, RouteAction } from '#~';
import { Route } from '#routing';

export default class RouteBuilder<TController extends new (...args: any[]) => any = any> {
  protected readonly action: RouteAction<TController>;
  protected iMiddleware?: MiddlewareAssignable[];
  protected iName?: string;
  protected iPriority?: number;
  protected readonly methods: '*' | HttpMethod[];
  protected readonly signature: string;

  constructor(methods: '*' | HttpMethod[], signature: string, action: RouteAction<TController>) {
    if (!methods.length)
      throw new TypeError('At least one HTTP method must be specified.');

    this.methods = methods;
    this.signature = signature;
    this.action = action;
  }

  build(): Route<TController> {
    return new Route(this.methods, this.signature, this.action, {
      priority: this.iPriority,
      middleware: this.iMiddleware,
      name: this.iName,
    });
  }

  middleware(...middleware: MiddlewareAssignable[]): this {
    if (!middleware.length)
      throw new TypeError('At least one middleware function, class or alias is required.');

    this.iMiddleware ??= [];
    this.iMiddleware.push(...middleware);

    return this;
  }

  name(name: string): this {
    this.iName = name;

    return this;
  }

  priority(priority: number): this {
    this.iPriority = priority;

    return this;
  }
}
