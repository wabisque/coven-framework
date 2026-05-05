import type { HttpMethod, MiddlewareAssignable, RouteAction, RouteGroup, RouteGroupCallback, RouteOptions } from '#~';
import { getApp } from '#internal/app.js';
import { RouteBuilder, RouteFallbackBuilder, RouteGroupBuilder, Router } from '#routing';

export default class RouteFacade {
  private static get router(): Router {
    return getApp().make(Router);
  }

  static any<TController extends new (...args: any[]) => any = any>(methods: '*' | HttpMethod | HttpMethod[], signature: string, action: RouteAction<TController>): RouteBuilder {
    if (Array.isArray(methods) && !methods.length)
      throw new TypeError('any() requires at least one HTTP method.');

    const builder = new RouteBuilder(methods == '*' || Array.isArray(methods) ? methods : [methods], signature, action);

    this.router.register(builder);

    return builder;
  }

  static default<TController extends new (...args: any[]) => any = any>(action: RouteAction<TController>, options?: RouteOptions): void {
    this.router.fallback(action, options);
  }

  static delete<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder {
    return this.any('DELETE', signature, action);
  }

  static fallback<TController extends new (...args: any[]) => any = any>(action: RouteAction<TController>): RouteFallbackBuilder {
    const builder = new RouteFallbackBuilder(action);

    this.router.fallback(builder);

    return builder;
  }

  static get<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder {
    return this.any(['GET', 'HEAD'], signature, action);
  }

  static group(callback: RouteGroupCallback): void;
  static group(group: Partial<RouteGroup>, callback: RouteGroupCallback): void;
  static group(callbackOrGroup: RouteGroupCallback | Partial<RouteGroup>, callback?: RouteGroupCallback): void {
    const group: Partial<RouteGroup> | undefined = typeof callbackOrGroup == 'function' ? undefined : callbackOrGroup;

    if (group && !Object.keys(group).length)
      throw new TypeError('At least one RouteGroup property must be specified.');

    callback = typeof callbackOrGroup == 'function' ? callbackOrGroup : callback!;

    this.router.group({
      middleware: group?.middleware ?? [],
      name: group?.name ?? '',
      prefix: group?.prefix ?? '',
      priority: group?.priority,
    }, callback);
  }

  static middleware(...middleware: MiddlewareAssignable[]): RouteGroupBuilder {
    if (!middleware.length)
      throw new TypeError('middleware() requires at least one middleware function, class or alias.');

    return new RouteGroupBuilder(this.router).middleware(...middleware);
  }

  static name(name: string): RouteGroupBuilder {
    return new RouteGroupBuilder(this.router).name(name);
  }

  static patch<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder {
    return this.any('PATCH', signature, action);
  }

  static post<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder {
    return this.any('POST', signature, action);
  }

  static prefix(prefix: string): RouteGroupBuilder {
    return new RouteGroupBuilder(this.router).prefix(prefix);
  }

  static priority(priority: number): RouteGroupBuilder {
    return new RouteGroupBuilder(this.router).priority(priority);
  }

  static put<TController extends new (...args: any[]) => any = any>(signature: string, action: RouteAction<TController>): RouteBuilder {
    return this.any('PUT', signature, action);
  }

  static route<TController extends new (...args: any[]) => any = any>(methods: '*' | HttpMethod | HttpMethod[], signature: string, action: RouteAction<TController>, options?: RouteOptions): void {
    if (!methods.length)
      throw new TypeError('route() requires at least one HTTP method.');

    this.router.register(methods == '*' || Array.isArray(methods) ? methods : [methods], signature, action, options);
  }
}
