import type { Container } from "@hex-js/container";
import type { FormRequest, Request } from "@hex-js/http";
import { HttpError, Response } from "@hex-js/http";
import { onTerminate, setRouteParameters } from "@hex-js/http/internal/http";
import type {
  HttpMethod,
  Middleware,
  MiddlewareClass,
  MiddlewareEntry,
  MiddlewareFunction,
  RouteAction,
  RouteGroupOptions,
  RouteParams,
} from "#routing";
import RouteDefinition from "#routing/RouteDefinition";
import RouteGroup from "#routing/RouteGroup";
import type { MiddlewareNames } from "#internal/middleware";
import { resolveMiddleware, runMiddleware } from "#internal/middleware";
import { buildPath, invokerOf, joinPaths, matchPath } from "#internal/routing";

// What a group stack gives the routes added inside it: every group's options, merged.
interface GroupState {
  readonly prefix: string;
  readonly name: string;
  readonly middleware: readonly MiddlewareEntry[];
  readonly where: Readonly<Record<string, string>>;
}

const ALL_METHODS: readonly HttpMethod[] = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const TOP: GroupState = { prefix: "", name: "", middleware: [], where: {} };

// The router (H3): routes by method and path, tried in the order they were added, each running a function or
// a controller's method with the request and the path's params, typed from the path. A GET route answers HEAD
// too. A path some route has, asked with a method none has, is 405 with `Allow` (OPTIONS, 204 with it);
// a path no route has, 404. It's the app's HTTP handler once RoutingServiceProvider is registered, and what
// the Route facade adds to.
//
// It runs middleware too (H4), as Laravel's kernel and router do: the global list around everything, 404s
// and 405s included, then a route's — its groups', then its own — around its action. Names are aliases or
// groups the router is told of; a middleware with terminate() has it run once the response has gone.
export default class Router {
  private readonly list: RouteDefinition[] = [];
  private readonly byName = new Map<string, RouteDefinition>();
  private readonly groupStack: GroupState[] = [];
  private readonly aliases = new Map<string, MiddlewareClass | MiddlewareFunction>();
  private readonly middlewareGroups = new Map<string, readonly MiddlewareEntry[]>();
  private globals: readonly MiddlewareEntry[] = [];

  get<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(["GET", "HEAD"], path, action);
  }

  post<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(["POST"], path, action);
  }

  put<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(["PUT"], path, action);
  }

  patch<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(["PATCH"], path, action);
  }

  delete<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(["DELETE"], path, action);
  }

  options<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(["OPTIONS"], path, action);
  }

  // Every method.
  any<TPath extends string, TController, TRequest extends FormRequest>(path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(ALL_METHODS, path, action);
  }

  // The methods listed (GET bringing HEAD with it).
  match<TPath extends string, TController, TRequest extends FormRequest>(methods: readonly HttpMethod[], path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    return this.add(methods.includes("GET") && !methods.includes("HEAD") ? [...methods, "HEAD"] : methods, path, action);
  }

  // Adds the routes `define` adds with the group's options: its prefix before their paths, its name prefix
  // before their names, its middleware before theirs, its constraints under theirs. Groups nest.
  group(options: RouteGroupOptions, define: (router: Router) => void) {
    const outer = this.groupStack.at(-1) ?? TOP;

    this.groupStack.push({
      prefix: joinPaths(outer.prefix, options.prefix ?? ""),
      name: outer.name + (options.name ?? ""),
      middleware: [...outer.middleware, ...options.middleware ?? []],
      where: { ...outer.where, ...options.where },
    });

    try {
      define(this);
    } finally {
      this.groupStack.pop();
    }
  }

  // A group, said a piece at a time, as Laravel's: `router.prefix("/api").name("api.").group(…)`.
  prefix(prefix: string) {
    return new RouteGroup(this).prefix(prefix);
  }

  name(prefix: string) {
    return new RouteGroup(this).name(prefix);
  }

  middleware(...entries: MiddlewareEntry[]) {
    return new RouteGroup(this).middleware(...entries);
  }

  where(constraints: Readonly<Record<string, string>>) {
    return new RouteGroup(this).where(constraints);
  }

  // Names a middleware for routes and groups to use (`auth`, `role:admin,owner`), as Laravel's.
  aliasMiddleware(name: string, middleware: MiddlewareClass | MiddlewareFunction) {
    this.aliases.set(name, middleware);

    return this;
  }

  // Names a list of middleware (`api`), used as one; a group's list can name other groups.
  middlewareGroup(name: string, entries: readonly MiddlewareEntry[]) {
    this.middlewareGroups.set(name, [...entries]);

    return this;
  }

  // Adds to a group's list, at its end, making the group if there isn't one.
  pushMiddlewareToGroup(name: string, entry: MiddlewareEntry) {
    return this.middlewareGroup(name, [...this.middlewareGroups.get(name) ?? [], entry]);
  }

  // Adds middleware every request runs through, matched or not, in order, around everything else.
  globalMiddleware(...entries: MiddlewareEntry[]) {
    this.globals = [...this.globals, ...entries];

    return this;
  }

  // Every route, in the order they're tried.
  routes(): readonly RouteDefinition[] {
    return this.list;
  }

  // The path to a named route, its params filled in (`url("invoices.show", { invoice: 12 })` is
  // "/invoices/12"); ones its path doesn't have go in the query string.
  url(name: string, params: Readonly<Record<string, string | number>> = {}) {
    const route = this.byName.get(name);

    if(!route)
      throw new Error(`No route is named "${name}".`);

    return buildPath(name, route.path, route.wheres, params);
  }

  // Answers a request (it's a RequestHandler): through the global middleware to the first route whose path
  // and method fit, then through its middleware to its action, its params set on the request and the route
  // bound in the request's scope. What the middleware with terminate() are to run is asked of the request's
  // kernel, with the response.
  async handle(request: Request, scope: Container): Promise<Response> {
    const names: MiddlewareNames = { aliases: this.aliases, groups: this.middlewareGroups };
    const terminable: Middleware[] = [];
    const response = await runMiddleware(resolveMiddleware(this.globals, names), request, scope, terminable, current => this.dispatch(current, scope, names, terminable));

    for(const middleware of terminable)
      onTerminate(request, () => middleware.terminate?.(request, response));

    return response;
  }

  private dispatch(request: Request, scope: Container, names: MiddlewareNames, terminable: Middleware[]): unknown {
    const method = request.method.toUpperCase();
    const allowed = new Set<HttpMethod>();

    for(const route of this.list) {
      const params = matchPath(route.pattern, request.path);

      if(!params)
        continue;

      if(!route.methods.some(each => each == method)) {
        route.methods.forEach(each => allowed.add(each));
        continue;
      }

      setRouteParameters(request, params);
      scope.instance(RouteDefinition, route);

      const excluded = resolveMiddleware(route.withoutMiddleware(), names).map(each => each.target);
      const stack = resolveMiddleware(route.middleware(), names).filter(each => !excluded.includes(each.target));

      return runMiddleware(stack, request, scope, terminable, current => route.invoker(current, params, scope));
    }

    if(!allowed.size)
      throw new HttpError(404, "Not Found");

    const allow = ALL_METHODS.filter(each => allowed.has(each) || each == "OPTIONS").join(", ");

    if(method == "OPTIONS")
      return Response.noContent().header("allow", allow);

    throw new HttpError(405, "Method Not Allowed", { headers: { allow } });
  }

  private add<TPath extends string, TController, TRequest extends FormRequest>(methods: readonly HttpMethod[], path: TPath, action: RouteAction<RouteParams<TPath>, TController, TRequest>) {
    const group = this.groupStack.at(-1) ?? TOP;
    const route = new RouteDefinition({
      methods,
      path: joinPaths(group.prefix, path),
      invoker: invokerOf(path, action),
      namePrefix: group.name,
      middleware: group.middleware,
      where: group.where,
      named: (named, name) => this.nameRoute(named, name),
    });

    this.list.push(route);

    return route;
  }

  // A name is one route's: naming a second the same is a mistake, said at once.
  private nameRoute(route: RouteDefinition, name: string) {
    const existing = this.byName.get(name);

    if(existing && existing !== route)
      throw new Error(`The route name "${name}" is already ${existing.methods[0]} ${existing.path}'s.`);

    this.byName.set(name, route);
  }
}
