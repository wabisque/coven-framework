import type { Container } from "@hex-js/container";
import type { FormRequest, FormRequestClass, Request, Response } from "@hex-js/http";
import type RouteDefinition from "#routing/RouteDefinition";

export { default as Route } from "#routing/Route";
export { default as RouteDefinition } from "#routing/RouteDefinition";
export { default as RouteGroup } from "#routing/RouteGroup";
export { default as Router } from "#routing/Router";
export { default as RoutingServiceProvider } from "#routing/RoutingServiceProvider";
export { default as URL } from "#routing/URL";
export { default as ValidateSignature } from "#routing/ValidateSignature";

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS";

// A path's params, read by TypeScript from the path itself: `"/invoices/{invoice}/lines/{line?}"` gives
// `{ invoice: string; line?: string }`. A param is a whole segment, as the router reads it.
export type RouteParams<TPath extends string> = Flatten<
  { readonly [TName in RequiredParam<Segment<TPath>>]: string } & { readonly [TName in OptionalParam<Segment<TPath>>]?: string }
>;

type Segment<TPath extends string> = TPath extends `${infer IHead}/${infer IRest}` ? IHead | Segment<IRest> : TPath;
type OptionalParam<TSegment> = TSegment extends `{${infer IName}?}` ? IName : never;
type RequiredParam<TSegment> = TSegment extends `{${string}?}` ? never : TSegment extends `{${infer IName}}` ? IName : never;
type Flatten<TObject> = { [TKey in keyof TObject]: TObject[TKey] };

// A route's handler as a function: given the request and the path's params.
export type RouteHandler<TParams> = (request: Request, params: TParams) => unknown;

// A route's handler as a controller's method: the class, and the name of a method that takes the request and
// the path's params, checked by TypeScript (`[InvoiceController, "show"]`). The controller is made for each
// request: from the request's scope if the class is bound, otherwise with `new`. A form request named after
// the method (H24) — `[SessionController, "store", LoginRequest]` — is made from the request, authorized and
// validated before the method runs, and given to it in the request's place: the method must take it.
export type ControllerAction<TController, TParams, TRequest extends FormRequest = FormRequest> =
  | readonly [new (...args: never[]) => TController, ControllerMethod<TController, Request, TParams>]
  | readonly [new (...args: never[]) => TController, ControllerMethod<TController, TRequest, TParams>, FormRequestClass<TRequest>];

type ControllerMethod<TController, TRequest, TParams> = {
  [TKey in keyof TController]: TController[TKey] extends (request: TRequest, params: TParams) => unknown ? TKey : never;
}[keyof TController] & string;

// What a route runs: a function or a controller's method.
export type RouteAction<TParams, TController, TRequest extends FormRequest = FormRequest> =
  | RouteHandler<TParams>
  | ControllerAction<TController, TParams, TRequest>;

// A route's action as the router runs it, whichever kind it was.
export type RouteInvoker = (request: Request, params: Readonly<Record<string, string>>, scope: Container) => unknown;

// What a group gives the routes inside it (H3): a prefix for their paths, one for their names, middleware
// before their own (H4), and constraints on params.
export interface RouteGroupOptions {
  prefix?: string;
  name?: string;
  middleware?: readonly MiddlewareEntry[];
  where?: Readonly<Record<string, string>>;
}

// The rest of the stack, from a middleware (H4): the routes' answer, or the next middleware's, always as a
// Response, so a middleware can change it on its way back.
export type Next = (request: Request) => Promise<Response>;

// A middleware as a class, as Laravel's (H4): handle() gets the request, the rest of the stack and the
// parameters its name gave (`role:admin,owner` gives "admin", "owner"), and gives back a Response or a value
// that becomes one; it can act before calling next(), after, or instead of it. terminate(), if it has one,
// runs once the response has gone, with the response sent.
export interface Middleware {
  handle(request: Request, next: Next, ...params: string[]): unknown;
  terminate?(request: Request, response: Response): unknown;
}

// A middleware's class: made for each request, from the request's scope if it's bound, otherwise with `new`.
export type MiddlewareClass = new (...args: never[]) => Middleware;

// A middleware as a function, as Laravel's closures.
export type MiddlewareFunction = (request: Request, next: Next, ...params: string[]) => unknown;

// What a route, a group or the router's lists name a middleware by: an alias or a group's name (with
// parameters after a colon, `throttle:60,1`), a class, or a function.
export type MiddlewareEntry = string | MiddlewareClass | MiddlewareFunction;

// What a route definition is made from: its methods and full path, its action, and what its group gave it.
export interface RouteDefinitionOptions {
  methods: readonly HttpMethod[];
  path: string;
  invoker: RouteInvoker;
  namePrefix: string;
  middleware: readonly MiddlewareEntry[];
  where: Readonly<Record<string, string>>;
  // Called when the route is named, so the router can find it by its name.
  named: (route: RouteDefinition, name: string) => void;
}
