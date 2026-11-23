import type { Container } from "@hex-js/container";
import type Request from "#http/Request";

export { default as ErrorHandler } from "#http/ErrorHandler";
export { default as HttpError } from "#http/HttpError";
export { default as HttpKernel } from "#http/HttpKernel";
export { default as JsonResource } from "#http/JsonResource";
export { default as Request } from "#http/Request";
export { default as Response } from "#http/Response";

// What answers a request — the router (H3), or a function given to serve(): given the request and its
// container scope, it gives back a Response or a value that becomes one (see toResponse()).
export type RequestHandler = (request: Request, scope: Container) => unknown;

export interface HttpKernelOptions {
  // The most bytes a body may have; 1 MB unless said.
  maxBodyBytes?: number;
}

export interface ServeOptions extends HttpKernelOptions {
  // What answers requests; the one bound to HTTP_HANDLER unless said (the router, with RoutingServiceProvider).
  handler?: RequestHandler;
  // The interface to listen on; Node's default (every one) unless said.
  host?: string;
  // The port to listen on, 3000 unless said; 0 for a free one.
  port?: number;
}

// A server serve() started: the port it listens on, and close(), which stops it (once, however often it's
// called) and waits for the requests it's answering.
export interface HttpServer {
  readonly port: number;
  close(): Promise<void>;
}

export interface HttpErrorOptions {
  headers?: Readonly<Record<string, string>>;
}

export interface ResponseOptions {
  headers?: Readonly<Record<string, HeaderValue | undefined>>;
  status?: number;
}

export type HeaderValue = string | number | readonly string[];

// A cookie a response sets (`response.cookie(name, value, options)`), as Laravel's: kept for `minutes`, or
// until the browser closes; on every path unless said, for this host only, HttpOnly and SameSite=Lax unless
// said. SameSite=None needs `secure`, as browsers drop it otherwise.
export interface CookieOptions {
  minutes?: number;
  path?: string;
  domain?: string | null;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: "lax" | "strict" | "none";
}

// What other packages give each request, each declaring its own key: its session (`@hex-js/session`'s
// `session: Session`), so request.session() is typed by what's there.
export interface RequestServices {}

// A request's session, as @hex-js/session declares it; never without it.
export type RequestSession = RequestServices extends { session: infer TSession } ? TSession : never;

// A request's signed-in user, as @hex-js/auth declares it (the model an app's HexAuth names); without it, what
// any user is, at the least: something with a key, as a model has.
export type RequestUser = RequestServices extends { user: infer TUser } ? TUser : { getKey(): unknown };

// What finds a request's user: what @hex-js/auth binds to USER_RESOLVER.
export type UserResolver = (request: Request) => Promise<RequestUser | null>;

// A query string's value: a key given more than once is an array.
export type QueryValue = string | string[];

export interface ErrorHandlerOptions {
  // Whether a 500 shows the error's message, class and stack; off unless said. The default handler sets it from
  // the configuration's `app.debug` (H6); a handler an app binds says so itself: `debug: config("app.debug")`.
  debug?: boolean;
  // Where reported errors go; the console unless said, until Hex has logging.
  log?: (error: unknown) => void;
}

// An error's class, as the error handler is taught it: any class, abstract ones too.
export type ErrorClass<TError> = abstract new (...args: never[]) => TError;

// Reports an error of a class; giving back false stops the rest of its reporting.
export type ErrorReporter<TError> = (error: TError) => unknown;

// Renders an error of a class: what it gives back becomes the response, undefined leaves it to the rest.
export type ErrorRenderer<TError> = (error: TError, request: Request) => unknown;
