import type { HttpMethod, MiddlewareAssignable, RouteAction, RouteGroup, RouteGroupCallback, RouteOptions } from '#~';
import { Route, RouteBuilder, RouteFallbackBuilder, RouteMatch, RouterContext } from '#routing';

export default class Router {
  private readonly aliases: Record<string, Route>;
  private readonly builders: [builder: RouteBuilder, offset: number][];
  private readonly context: RouterContext;
  private fallbackBuilder?: RouteFallbackBuilder;
  private iFallback?: Route;
  private readonly routes: Route[];

  constructor() {
    this.aliases = {};
    this.context = new RouterContext;
    this.routes = [];
    this.builders = [];
  }

  fallback<TController extends new (...args: any[]) => any = any>(builder: RouteFallbackBuilder<TController>): void;
  fallback<TController extends new (...args: any[]) => any = any>(action: RouteAction<TController>, options?: RouteOptions): void;
  fallback<TController extends new (...args: any[]) => any = any>(builderOrAction: RouteFallbackBuilder<TController> | RouteAction<TController>, options?: RouteOptions): void {
    if (this.iFallback || this.fallbackBuilder)
      throw new Error('Fallback route has already been defined. Only one fallback route is allowed.');

    if (builderOrAction instanceof RouteFallbackBuilder)
      this.fallbackBuilder = builderOrAction;
    else {
      let action = builderOrAction;
      let { middleware } = (options ??= {});

      this.iFallback = new Route('*', '', action, { middleware: this.sanitizeMiddleware(middleware) });
    }
  }

  group(group: RouteGroup, callback: RouteGroupCallback): void {
    this.context.push(group);

    try {
      callback();
    } catch (error: any) {
      throw error;
    } finally {
      this.context.pop();
    }
  }

  match(method: HttpMethod, url: string): RouteMatch {
    this.resolve();

    let match: [route?: Route, params?: Record<string, string>] | null = null;

    for (const route of this.routes) {
      const priority = match?.[0]?.priority ?? 0;
      const specificity = match?.[0]?.specificity ?? 0;
      const check = (priority >= 0 && (route.priority > priority || route.priority < 0))
        || (route.priority == priority && route.specificity > specificity);

      if (check) {
        const params = route.matches(method, url);

        if (params)
          match = [route, params];
      }
    }

    match ??= this.iFallback ? [this.iFallback] : [];

    return new RouteMatch(...match);
  }

  register<TController extends new (...args: any[]) => any = any>(builder: RouteBuilder<TController>): void;
  register<TController extends new (...args: any[]) => any = any>(methods: '*' | HttpMethod[], signature: string, action: RouteAction<TController>, options?: RouteOptions): void;
  register<TController extends new (...args: any[]) => any = any>(builderOrMethods: RouteBuilder<TController> | '*' | HttpMethod[], signature?: string, action?: RouteAction<TController>, options?: RouteOptions): void {
    if (builderOrMethods instanceof RouteBuilder)
      this.builders.push([builderOrMethods, this.routes.length]);
    else {
      let methods = builderOrMethods!;
      let { priority = this.context.priority, middleware, name } = (options ??= {});

      if (!methods.length)
        throw new TypeError('At least one HTTP method must be specified.');

      if (typeof name == 'string' && name in this.aliases)
        throw new Error(`Route name "${name}" is already in use. Route names must be unique.`);

      const route = new Route(
        methods,
        this.sanitizeSignature(signature!),
        action!,
        {
          priority,
          middleware: this.sanitizeMiddleware(middleware),
          name: this.sanitizeName(name),
        }
      );

      if (typeof name == 'string')
        this.aliases[name] = route;

      this.routes.push(route);
    }
  }

  private resolve(): void {
    for (let index = 0; index < this.builders.length; index++) {
      const [builder, offset] = this.builders[index];
      const route = builder.build();

      if (typeof route.name == 'string') {
        if (route.name in this.aliases)
          throw new Error(`Route name "${route.name}" is already in use. Route names must be unique.`);

        this.aliases[route.name] = route;
      }

      this.routes.splice(offset + index, 0, route);
    }

    if (this.fallbackBuilder) {
      this.iFallback = this.fallbackBuilder.build();
      this.fallbackBuilder = undefined;
    }

    this.builders.splice(0, this.builders.length);
  }

  private sanitizeMiddleware(middleware: MiddlewareAssignable[] = []): MiddlewareAssignable[] {
    return [
      ...this.context.middleware,
      ...middleware,
    ];
  }

  private sanitizeName(name?: string | null): string | null {
    return name != null ? this.context.name + name : null;
  }

  private sanitizeSignature(signature: string): string {
    return `${this.context.prefix}/${signature}`;
  }
}
