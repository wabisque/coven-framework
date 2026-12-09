import type { HttpMethod, MiddlewareEntry, RouteDefinitionOptions, RouteInvoker } from "#routing";
import type { CompiledPath } from "#internal/routing";
import { compilePath } from "#internal/routing";

// What `Route.get()` and the rest give back (H3, Laravel's Route): a route, its methods, full path (its
// group's prefix included) and action, and what's said of it after — `.name()`, `.where()`, `.middleware()`.
export default class RouteDefinition {
  readonly methods: readonly HttpMethod[];
  readonly path: string;
  readonly invoker: RouteInvoker;
  private readonly namePrefix: string;
  private readonly named: RouteDefinitionOptions["named"];
  private routeName: string | null = null;
  private middlewareEntries: readonly MiddlewareEntry[];
  private excludedEntries: readonly MiddlewareEntry[] = [];
  private constraints: Readonly<Record<string, string>>;
  private compiled: CompiledPath;

  constructor(options: RouteDefinitionOptions) {
    this.methods = options.methods;
    this.path = options.path;
    this.invoker = options.invoker;
    this.namePrefix = options.namePrefix;
    this.named = options.named;
    this.middlewareEntries = options.middleware;
    this.constraints = options.where;
    this.compiled = compilePath(this.path, this.constraints);
  }

  // Its name, its group's prefix before it (`invoices.` and `show`); the router finds it by it for url().
  name(): string | null;
  name(name: string): this;
  name(name?: string): string | null | this {
    if(name === undefined)
      return this.routeName;

    this.routeName = this.namePrefix + name;
    this.named(this, this.routeName);

    return this;
  }

  // Constrains params by regular expressions, whole: `.where("invoice", "[0-9]+")` or
  // `.where({ invoice: "[0-9]+" })`. A path that doesn't fit doesn't match the route.
  where(name: string, pattern: string): this;
  where(constraints: Readonly<Record<string, string>>): this;
  where(nameOrConstraints: string | Readonly<Record<string, string>>, pattern = "") {
    const added = typeof nameOrConstraints == "string" ? { [nameOrConstraints]: pattern } : nameOrConstraints;

    this.constraints = { ...this.constraints, ...added };
    this.compiled = compilePath(this.path, this.constraints);

    return this;
  }

  // Constrains params to digits, letters, either, a UUID or a ULID, as Laravel's whereNumber() and the rest.
  whereNumber(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[0-9]+"])));
  }

  whereAlpha(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[a-zA-Z]+"])));
  }

  whereAlphaNumeric(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[a-zA-Z0-9]+"])));
  }

  // A ULID: 26 characters of Crockford's base32, the first no more than 7 (H37).
  whereUlid(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}"])));
  }

  whereUuid(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[\\da-fA-F]{8}-[\\da-fA-F]{4}-[\\da-fA-F]{4}-[\\da-fA-F]{4}-[\\da-fA-F]{12}"])));
  }

  // The middleware it runs through, after its group's (H4): aliases or groups by name (`auth`,
  // `role:admin,owner`), classes or functions. Without any, the ones it has.
  middleware(): readonly MiddlewareEntry[];
  middleware(...entries: MiddlewareEntry[]): this;
  middleware(...entries: MiddlewareEntry[]): readonly MiddlewareEntry[] | this {
    if(!entries.length)
      return this.middlewareEntries;

    this.middlewareEntries = [...this.middlewareEntries, ...entries];

    return this;
  }

  // That the user may do something to use it (H71), as Laravel's `->can()`: sugar for `.middleware("can:view-reports")`, the `can` middleware @coven-js/auth aliases — an ability defined on no model
  // (Gate.define()), with strings it's asked with after (`.can("view-term", "2026")`). 403 if it isn't theirs, 401 if no one's signed in.
  can(ability: string, ...parameters: string[]) {
    return this.middleware(`can:${[ability, ...parameters].join(",")}`);
  }

  // Middleware it doesn't run through, though its group has it, as Laravel's withoutMiddleware(): by name
  // (whatever parameters it was given), class or function; the global list isn't a route's to leave. Without
  // any, those.
  withoutMiddleware(): readonly MiddlewareEntry[];
  withoutMiddleware(...entries: MiddlewareEntry[]): this;
  withoutMiddleware(...entries: MiddlewareEntry[]): readonly MiddlewareEntry[] | this {
    if(!entries.length)
      return this.excludedEntries;

    this.excludedEntries = [...this.excludedEntries, ...entries];

    return this;
  }

  // Its param constraints, and its path compiled with them, for the router.
  get wheres(): Readonly<Record<string, string>> {
    return this.constraints;
  }

  get pattern(): CompiledPath {
    return this.compiled;
  }
}
