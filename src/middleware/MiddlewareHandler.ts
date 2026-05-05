import type { MiddlewareUsable } from '#~';

export default class MiddlewareHandler {
  private readonly globals: MiddlewareUsable[];
  private readonly groups: Record<string, MiddlewareUsable[]>;

  get middleware(): MiddlewareUsable[] {
    return [...this.globals];
  }

  constructor() {
    this.globals = [];
    this.groups = {};
  }

  group(name: string, ...middleware: MiddlewareUsable[]): void {
    if (!middleware.length)
      throw new TypeError('group() requires at least one middleware function or class.');

    if (name in this.groups)
      throw new Error(`Middleware group "${name}" is already defined. Group names must be unique.`);

    this.groups[name] = middleware;
  }

  resolve(name: string): MiddlewareUsable[] {
    if (name in this.groups)
      return this.groups[name];

    throw new Error(`Middleware group "${name}" does not exist. Define it using MiddlewareHandler.group("${name}", [...]).`);
  }

  use(...middleware: MiddlewareUsable[]): void {
    if (!middleware.length)
      throw new TypeError('use() requires at least one middleware function or class.');

    this.globals.push(...middleware);
  }
}
