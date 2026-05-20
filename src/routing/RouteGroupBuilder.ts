import type { MiddlewareAssignable, RouteGroupCallback } from '#!';
import { type Router } from '#routing';

export default class RouteGroupBuilder {
  private done: boolean;
  private iMiddleware?: MiddlewareAssignable[];
  private iName?: string;
  private iPrefix?: string;
  private iPriority?: number;
  private readonly router: Router;

  constructor(router: Router) {
    this.router = router;

    this.done = false;
  }

  group(callback: RouteGroupCallback): void {
    if (this.done)
      throw new Error('Route group has already been created. group() can only be called once per builder.');

    this.router.group({
      middleware: this.iMiddleware ?? [],
      name: this.iName ?? '',
      prefix: this.iPrefix ?? '',
      priority: this.iPriority,
    }, callback);

    this.done = true;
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

  prefix(prefix: string): this {
    this.iPrefix = prefix;

    return this;
  }

  priority(priority: number): this {
    this.iPriority = priority;

    return this;
  }
}
