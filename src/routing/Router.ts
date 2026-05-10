import Route from './Route.ts';
import type RouteBuilder from './RouteBuilder.ts';

export default class Router {
  private readonly aliases: Map<string, Route>;
  private readonly builders: [pointer: number, route: RouteBuilder][];
  private readonly routes: Route[];

  constructor() {
    this.aliases = new Map;
    this.builders = [];
    this.routes = [];
  }
}
