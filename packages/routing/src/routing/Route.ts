import type { ControllerClass, HttpMethod, MiddlewareEntry, RouteAction, RouteGroupOptions, RouteParams } from "#routing";
import Router from "#routing/Router";
import { router } from "#internal/routing";

// The Route facade (H3), as Laravel's: `Route.get("/invoices/{invoice}", [InvoiceController, "show"])
// .name("invoices.show")`. It adds to the router of the app that last registered RoutingServiceProvider, so a
// routes file needs no router handed to it, and a test's fresh app takes over when it's made.
export default class Route {
  static get<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().get(path, action);
  }

  static post<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().post(path, action);
  }

  static put<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().put(path, action);
  }

  static patch<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().patch(path, action);
  }

  static delete<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().delete(path, action);
  }

  static options<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().options(path, action);
  }

  static any<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().any(path, action);
  }

  static match<TPath extends string, TController extends ControllerClass>(methods: readonly HttpMethod[], path: TPath, action: RouteAction<RouteParams<TPath>, TController>) {
    return router().match(methods, path, action);
  }

  static group(options: RouteGroupOptions, define: (router: Router) => void) {
    router().group(options, define);
  }

  static prefix(prefix: string) {
    return router().prefix(prefix);
  }

  static name(prefix: string) {
    return router().name(prefix);
  }

  static middleware(...entries: MiddlewareEntry[]) {
    return router().middleware(...entries);
  }

  static can(ability: string, ...parameters: string[]) {
    return router().can(ability, ...parameters);
  }

  static where(constraints: Readonly<Record<string, string>>) {
    return router().where(constraints);
  }

  static url(name: string, params: Readonly<Record<string, string | number>> = {}) {
    return router().url(name, params);
  }
}

