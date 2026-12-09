import type { MiddlewareEntry, RouteGroupOptions } from "#routing";
import type Router from "#routing/Router";

// A group said a piece at a time (H3), as Laravel's: `Route.prefix("/api").name("api.").middleware("auth")
// .group(() => { … })`. Each piece adds to what the group gives the routes inside it.
export default class RouteGroup {
  private readonly router: Router;
  private options: RouteGroupOptions = {};

  constructor(router: Router) {
    this.router = router;
  }

  prefix(prefix: string) {
    this.options = { ...this.options, prefix: [this.options.prefix ?? "", prefix].join("/") };

    return this;
  }

  name(prefix: string) {
    this.options = { ...this.options, name: (this.options.name ?? "") + prefix };

    return this;
  }

  middleware(...entries: MiddlewareEntry[]) {
    this.options = { ...this.options, middleware: [...this.options.middleware ?? [], ...entries] };

    return this;
  }

  // The routes of the group need the user to be able to something (H71): `.middleware("can:view-reports")`'s sugar, as a route's `.can()`.
  can(ability: string, ...parameters: string[]) {
    return this.middleware(`can:${[ability, ...parameters].join(",")}`);
  }

  where(constraints: Readonly<Record<string, string>>) {
    this.options = { ...this.options, where: { ...this.options.where, ...constraints } };

    return this;
  }

  // Adds the routes `define` adds, with the group's options.
  group(define: (router: Router) => void) {
    this.router.group(this.options, define);
  }
}
