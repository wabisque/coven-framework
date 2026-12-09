import type { Container } from "@coven-js/container";
import type { Rules } from "@coven-js/validation";
import type FormRequest from "#http/FormRequest";
import type JsonResource from "#http/JsonResource";
import type Request from "#http/Request";
import type UploadedFile from "#http/UploadedFile";
import "#internal/pagination";

export { default as AnonymousResourceCollection } from "#http/AnonymousResourceCollection";
export { default as ErrorHandler } from "#http/ErrorHandler";
export { default as FormRequest } from "#http/FormRequest";
export { default as HttpError } from "#http/HttpError";
export { default as HttpKernel } from "#http/HttpKernel";
export { default as JsonResource } from "#http/JsonResource";
export { default as MissingValue } from "#http/MissingValue";
export { default as Request } from "#http/Request";
export { default as ResourceCollection } from "#http/ResourceCollection";
export { default as Response } from "#http/Response";
export { default as ResponseFactory } from "#http/ResponseFactory";
export { default as UploadedFile } from "#http/UploadedFile";
export { default as ValidatedInput } from "#http/ValidatedInput";

// What answers a request — the router (H3), or a function given to serve(): given the request and its
// container scope, it gives back a Response or a value that becomes one (see toResponse()).
export type RequestHandler = (request: Request, scope: Container) => unknown;

// A form request's class (H24), as a controller's `requests` names it: made from the request the route matched.
export type FormRequestClass<TRequest> = new (request: Request) => TRequest;

// What FormRequest.rules() gives a class to extend: a form request whose rules() is given, declared here so
// TypeScript doesn't count it abstract, as `Command.signature()`'s `SignedCommand`.
export interface RulesRequest<TRules extends Rules> extends FormRequest<TRules> {
  rules(): TRules;
}

// The proxies whose `X-Forwarded-*` headers are believed (H42): none (the default), a list of addresses and subnets (`"10.0.0.0/8"`, `"loopback"`, `"private"`), or `"*"`.
export type ProxySetting = "*" | readonly string[];

export interface HttpKernelOptions {
  // The most bytes a body may have; 1 MB unless said. A form with files (`multipart/form-data`) has `uploads` limits too.
  maxBodyBytes?: number;
  // What a form with files may be (`config("http.uploads")` unless said).
  uploads?: UploadSettings;
  // Which proxies in front of the server are trusted to say who the client is and whether it was HTTPS (`config("http.trustedProxies")` unless said). None unless said:
  // `request.ip()` is then the connection's own address, which behind a proxy is the proxy's.
  trustedProxies?: ProxySetting;
}

export interface ServeOptions extends HttpKernelOptions {
  // What answers requests; the one bound to HTTP_HANDLER unless said (the router, with RoutingServiceProvider).
  handler?: RequestHandler;
  // The interface to listen on; Node's default (every one) unless said.
  host?: string;
  // The port to listen on, 3000 unless said; 0 for a free one.
  port?: number;
  // The server's time limits and size limits (H42), each from `config("http.timeouts")` unless said here.
  timeouts?: HttpTimeouts;
}

// How long a server waits, in milliseconds: for a request's headers (`headers`, 66 s — more than `keepAlive`, as Node needs), for a whole request (`request`, 2 minutes), for an
// idle connection to be used again (`keepAlive`, 65 s: more than a proxy's 60, so the proxy never uses a connection just as it closes), and for the requests being answered when
// the server stops, before their connections are cut (`shutdown`, 25 s). `maxHeaderBytes` caps the headers (16 KB).
export interface HttpTimeouts {
  headers?: number;
  request?: number;
  keepAlive?: number;
  shutdown?: number;
  maxHeaderBytes?: number;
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

// What other packages give each request, each declaring its own key: its session (`@coven-js/session`'s
// `session: Session`), so request.session() is typed by what's there.
export interface RequestServices {}

// A request's session, as @coven-js/session declares it; never without it.
export type RequestSession = RequestServices extends { session: infer TSession } ? TSession : never;

// A request's signed-in user, as @coven-js/auth declares it (the model an app's CovenAuth names); without it, what
// any user is, at the least: something with a key, as a model has.
export type RequestUser = RequestServices extends { user: infer TUser } ? TUser : { getKey(): unknown };

// What a resource is of: the item JsonResource<TItem> was made with.
export type ResourceOf<TResource> = TResource extends JsonResource<infer IItem> ? IItem : never;

// What a resource's model's relations are, by name, as each is once loaded: @coven-js/coven declares
// `relations` for models (from @coven-js/database's types), so whenLoaded() takes a model's relations' names and
// gives what each is. For anything else, any name, and `unknown`. `resource` is only the type it's for.
export interface ResourceRelations<TResource> {
  readonly resource?: TResource;
}

type RelationsOfResource<TResource> = ResourceRelations<TResource> extends { relations: infer IRelations }
  ? IRelations
  : Readonly<Record<string, unknown>>;

export type LoadedRelationName<TResource> = keyof RelationsOfResource<TResource> & string;

export type LoadedRelationValue<TResource, TName extends string> = TName extends keyof RelationsOfResource<TResource>
  ? RelationsOfResource<TResource>[TName]
  : unknown;

// What finds a request's user: what @coven-js/auth binds to USER_RESOLVER.
export type UserResolver = (request: Request) => Promise<RequestUser | null>;

// A query string's value: a key given more than once is an array.
export type QueryValue = string | string[];

// What `config("logging.requests")` says of logging each request (H34), as the HTTP kernel reads it: a line when the response has gone —
// `POST /api/register 201 34ms`, the request's id and IP — `info` for a success or a redirect, `notice` for a refusal (4xx), `error` for a
// failure (5xx), and at least `warning` for one that took `slow` milliseconds or more. `except` are paths to leave out: exact, or ending in `*`
// for a prefix (the one that sets a cookie on every page load, a health check). Off unless `enabled`.
export interface RequestLogSettings {
  readonly enabled: boolean;
  readonly except: readonly string[];
  readonly slow: number | null;
}

export interface ErrorHandlerOptions {
  // Whether a 500 shows the error's message, class and stack; off unless said. The default handler sets it from
  // the configuration's `app.debug` (H6); a handler an app binds says so itself: `debug: config("app.debug")`.
  debug?: boolean;
  // Where reported errors go, with what's known of where they came from (a request's `method` and `path`, never its query,
  // which may hold a token); the console unless said. The default handler writes them to the app's log (H27) when it has one.
  log?: (error: unknown, context: Readonly<Record<string, unknown>>) => void;
}

// An error's class, as the error handler is taught it: any class, abstract ones too.
export type ErrorClass<TError> = abstract new (...args: never[]) => TError;

// Reports an error of a class; giving back false stops the rest of its reporting.
export type ErrorReporter<TError> = (error: TError) => unknown;

// Renders an error of a class: what it gives back becomes the response, undefined leaves it to the rest.
export type ErrorRenderer<TError> = (error: TError, request: Request) => unknown;

// What a form with files (`multipart/form-data`, H67) may be, in bytes (`config("http.uploads")`): `maxBytes`, the whole request, files included (20 MB); `memoryBytes`, the most a file
// may be to be held in memory, a larger one being written to a temporary file as it arrives (1 MB); `maxFiles`, how many files one request may carry (20); and `tempPath`, where those
// temporary files go (the system's temporary folder, in a `coven-uploads` folder). The form's text fields are held to `maxBodyBytes`, as any other body's.
export interface UploadSettings {
  maxBytes?: number;
  memoryBytes?: number;
  maxFiles?: number;
  tempPath?: string;
}

// What a file is made from, when the request is read (the parser's business, not an app's).
export interface UploadedFileSource {
  readonly name: string;
  readonly clientType: string;
  readonly size: number;
  readonly head: Buffer;
  readonly memory: Buffer | null;
  readonly path: string | null;
}

// A place files are kept, as the storage package's disks are: given a folder and a file, it keeps the file there under a name made for it and says where.
export interface FileDisk {
  putFile(directory: string, file: UploadedFile): Promise<string>;
  putFileAs(directory: string, file: UploadedFile, name: string): Promise<string>;
}

// What finds a disk by its name (the default one without): what @coven-js/storage binds to FILE_DISKS, so `file.store("avatars")` works.
export type FileDisks = (name?: string) => FileDisk;
