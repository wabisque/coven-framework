import type { MiddlewareAssignable, RouteGroup } from '#~';

export default class RouterContext {
  private readonly stack: RouteGroup[];

  constructor() {
    this.stack = [];
  }

  get middleware(): MiddlewareAssignable[] {
    return this.stack.flatMap(group => group.middleware);
  }

  get name(): string {
    return this.stack.map(group => group.name).join('');
  }

  get prefix(): string {
    return this.stack.map(group => group.prefix).join('/');
  }

  get priority(): number {
    return this.stack.at(-1)?.priority ?? 0;
  }

  pop(): void {
    this.stack.pop();
  }

  push(group: RouteGroup): void {
    this.stack.push(group);
  }
}
