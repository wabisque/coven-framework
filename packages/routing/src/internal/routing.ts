import type { Application } from "@coven-js/foundation";
import type { FormRequestClass, Request } from "@coven-js/http";
import { FormRequest, HttpError } from "@coven-js/http";
import type { ControllerClass, RouteAction, RouteInvoker, RouteParams, HttpMethod, MiddlewareEntry } from "#routing";
import Router from "#routing/Router";

// A path segment that's a param, Laravel's way, as Mana's router reads it: `{id}`, or `{id?}` when it may be
// left out.
const PARAM = /^\{(?<name>[A-Za-z_][A-Za-z0-9_]*)(?<optional>\??)\}$/;

// What a param matches without a `where` constraint: one segment.
const SEGMENT = "[^/]+";

// A path's param, as compiled: its name, the group that captures it, and whether it may be left out.
export interface PathParam {
  readonly name: string;
  readonly group: string;
  readonly optional: boolean;
}

// A route's path as a pattern, with its params in order.
export interface CompiledPath {
  readonly pattern: RegExp;
  readonly params: readonly PathParam[];
}

// The app the Route facade adds to: the last to register RoutingServiceProvider (H3).
let facadeApp: Application | null = null;

export function setRouteApplication(app: Application) {
  facadeApp = app;
}

export function routeApplication(): Application {
  if(!facadeApp)
    throw new Error("Route has no app to add to: register RoutingServiceProvider with the app first.");

  return facadeApp;
}

// A path after a group's prefix: ("/api", "invoices") is "/api/invoices", ("", "/") is "/".
export function joinPaths(prefix: string, path: string) {
  const joined = `/${[prefix, path].join("/")}`.replace(/\/{2,}/g, "/");

  return joined.length > 1 && joined.endsWith("/") ? joined.slice(0, -1) : joined;
}

// A full path as a pattern: plain segments match themselves, `{name}` one segment (or what its `where`
// constraint says) and captures it, `{name?}` the same or nothing. A trailing slash is optional. Each param is
// captured by a group of its own name (`p0`, `p1`…), so a constraint's own groups don't throw the others off.
export function compilePath(path: string, where: Readonly<Record<string, string>>): CompiledPath {
  const params: PathParam[] = [];
  const source = path.split("/").filter(Boolean).map((text, index) => {
    if(text.startsWith(":"))
      throw new Error(`The route "${path}" writes a param as "${text}"; Coven writes params Laravel's way: "{${text.slice(1)}}".`);

    const param = PARAM.exec(text)?.groups;

    if(!param) {
      if(text.includes("{") || text.includes("}"))
        throw new Error(`The route "${path}" has "${text}"; a param is a whole segment, "{name}" or "{name?}", named with letters, digits and _.`);

      return `/${escapeRegExp(text)}`;
    }

    const name = param.name ?? "";
    const optional = param.optional == "?";
    const group = `p${index}`;
    const constraint = where[name];

    if(params.some(existing => existing.name == name))
      throw new Error(`The route "${path}" has {${name}} twice; each param needs its own name.`);

    params.push({ name, group, optional });

    const capture = `/(?<${group}>${constraint === undefined ? SEGMENT : `(?:${checkConstraint(path, name, constraint)})`})`;

    return optional ? `(?:${capture})?` : capture;
  });

  return { pattern: new RegExp(`^${source.join("")}/?$`, "s"), params };
}

// A `where` constraint, checked to be a regular expression, with a clearer error than RegExp's.
function checkConstraint(path: string, name: string, constraint: string) {
  try {
    new RegExp(constraint);
  } catch(error) {
    throw new Error(`The route "${path}" constrains {${name}} with "${constraint}", which isn't a regular expression.`, { cause: error });
  }

  return constraint;
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// The params a path gives, decoded, or null if the pattern doesn't match it. An optional param left out isn't
// among them; one that doesn't decode (`%E0`) is a 400.
export function matchPath(compiled: CompiledPath, path: string): Readonly<Record<string, string>> | null {
  const match = compiled.pattern.exec(path);

  if(!match)
    return null;

  const params: Record<string, string> = Object.create(null);

  for(const param of compiled.params) {
    const value = match.groups?.[param.group];

    if(value === undefined)
      continue;

    try {
      params[param.name] = decodeURIComponent(value);
    } catch(error) {
      if(!(error instanceof URIError))
        throw error;

      throw new HttpError(400, "Bad Request");
    }
  }

  return params;
}

// The path to a route with `params` filled in, as Laravel's route() builds it: a required param must be
// given, an optional one may be left out (its segment with it), and one with a `where` constraint must fit
// it. Params the path doesn't have go in the query string.
export function buildPath(name: string, path: string, where: Readonly<Record<string, string>>, params: Readonly<Record<string, string | number>>) {
  const used = new Set<string>();
  const segments = path.split("/").filter(Boolean).flatMap(text => {
    const param = PARAM.exec(text)?.groups;

    if(!param)
      return [text];

    const key = param.name ?? "";
    const value = params[key];

    used.add(key);

    if(value === undefined) {
      if(param.optional == "?")
        return [];

      throw new Error(`The route "${name}" needs {${key}} to make its URL.`);
    }

    const constraint = where[key];

    if(constraint !== undefined && !new RegExp(`^(?:${constraint})$`, "s").test(String(value)))
      throw new Error(`The route "${name}" constrains {${key}} to "${constraint}", which "${value}" doesn't fit.`);

    return [encodeURIComponent(String(value))];
  });
  const query = new URLSearchParams(Object.entries(params).filter(([key]) => !used.has(key)).map(([key, value]) => [key, String(value)]));
  const search = query.size ? `?${query}` : "";

  return `/${segments.join("/")}${search}`;
}

// Whether params a route's pattern gave have every param its path requires, which they always do: the pattern
// was made from the path. It's what lets them be passed on typed by the path.
function fits<TPath extends string>(params: unknown, path: TPath): params is RouteParams<TPath> {
  return typeof params == "object" && params !== null && path.split("/").every(text => {
    const name = PARAM.exec(text)?.groups;

    return !name || name.optional == "?" || Object.hasOwn(params, name.name ?? "");
  });
}

// A route's action, as the router runs it: a function is called with the request and the params; a
// controller is made — from the request's scope if its class is bound there, otherwise with `new` — and its
// method called the same way.
export function invokerOf<TPath extends string, TController extends ControllerClass>(path: TPath, action: RouteAction<RouteParams<TPath>, TController>): RouteInvoker {
  if(typeof action == "function") {
    return (request, params) => {
      if(!fits(params, path))
        throw new Error(`The route "${path}" was matched without its params.`);

      return action(request, params);
    };
  }

  const [Controller, method] = action;
  const FormRequestClass = formRequestOf(Controller, method);

  return async (request, params, scope) => {
    const controller = scope.has(Controller) ? scope.make(Controller) : new Controller();
    const handler: unknown = typeof controller == "object" && controller !== null ? Reflect.get(controller, method) : undefined;

    if(typeof handler != "function")
      throw new Error(`${Controller.name} has no method "${method}".`);

    let given: Request = request;

    // The form request, made from the request, authorised and validated before the method runs, in its place.
    if(FormRequestClass !== null) {
      const formRequest = new FormRequestClass(request);

      await formRequest.validateResolved();
      given = formRequest;
    }

    return Reflect.apply(handler, controller, [given, params]);
  };
}

// The form request a controller's `requests` names for a method (H24), or null.
function formRequestOf(Controller: ControllerClass, method: string): FormRequestClass<FormRequest> | null {
  const requests: unknown = Reflect.get(Controller, "requests");
  const named: unknown = typeof requests == "object" && requests !== null ? Reflect.get(requests, method) : undefined;

  if(named === undefined)
    return null;

  if(!isFormRequestClass(named))
    throw new Error(`${Controller.name}.requests.${method} must be a form request's class, as LoginRequest.`);

  return named;
}

// Whether a value is a form request's class. Honest: a class whose prototype is a FormRequest's extends it, and
// FormRequest's subclasses are made from the request, as its constructor is.
function isFormRequestClass(value: unknown): value is FormRequestClass<FormRequest> {
  return typeof value == "function" && value.prototype instanceof FormRequest;
}

export function router() {
  return routeApplication().make(Router);
}

// What a group stack gives the routes added inside it: every group's options, merged.
export interface GroupState {
  readonly prefix: string;
  readonly name: string;
  readonly middleware: readonly MiddlewareEntry[];
  readonly where: Readonly<Record<string, string>>;
}

export const ALL_METHODS: readonly HttpMethod[] = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];

export const TOP: GroupState = { prefix: "", name: "", middleware: [], where: {} };
