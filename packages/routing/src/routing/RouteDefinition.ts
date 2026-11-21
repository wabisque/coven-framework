import type { HttpMethod, RouteDefinitionOptions, RouteInvoker } from "#routing";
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
  private middlewareNames: readonly string[];
  private constraints: Readonly<Record<string, string>>;
  private compiled: CompiledPath;

  constructor(options: RouteDefinitionOptions) {
    this.methods = options.methods;
    this.path = options.path;
    this.invoker = options.invoker;
    this.namePrefix = options.namePrefix;
    this.named = options.named;
    this.middlewareNames = options.middleware;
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

  // Constrains params to digits, letters, either, or a UUID, as Laravel's whereNumber() and the rest.
  whereNumber(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[0-9]+"])));
  }

  whereAlpha(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[a-zA-Z]+"])));
  }

  whereAlphaNumeric(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[a-zA-Z0-9]+"])));
  }

  whereUuid(...names: string[]) {
    return this.where(Object.fromEntries(names.map(name => [name, "[\\da-fA-F]{8}-[\\da-fA-F]{4}-[\\da-fA-F]{4}-[\\da-fA-F]{4}-[\\da-fA-F]{12}"])));
  }

  // The middleware it runs through, after its group's, by name (`auth`, `role:admin,owner`); run from step 4
  // (H4). Without names, the ones it has.
  middleware(): readonly string[];
  middleware(...names: string[]): this;
  middleware(...names: string[]): readonly string[] | this {
    if(!names.length)
      return this.middlewareNames;

    this.middlewareNames = [...this.middlewareNames, ...names];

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
