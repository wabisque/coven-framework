import { AsyncLocalStorage } from "node:async_hooks";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import type { IncomingMessage } from "node:http";
import { Config } from "@coven-js/config";
import type { Container } from "@coven-js/container";
import { bindingKey } from "@coven-js/container";
import { LogManager } from "@coven-js/log";
import { isUploadedFile } from "@coven-js/validation/internal/files";
import type { CookieOptions, FileDisks, HttpTimeouts, ProxySetting, RequestLogSettings, RequestSession, UploadSettings, UserResolver, QueryValue } from "#http";
import ErrorHandler from "#http/ErrorHandler";
import HttpError from "#http/HttpError";
import JsonResource from "#http/JsonResource";
import { resolved } from "#internal/resources";
import type Request from "#http/Request";
import type { Spool } from "#internal/multipart";
import Response from "#http/Response";

// A JSON body nested deeper than this is refused (400), so reading it can't overflow the stack.
const MAX_DEPTH = 256;

// A request's route parameters, which the router sets (H3) and Request.route() reads. They're kept here, not
// on the request, so setting them isn't part of Request's API.
const ROUTE_PARAMETERS = new WeakMap<Request, Readonly<Record<string, string>>>();

// The request a copy was made from (H24's form requests): what the router, StartSession and the kernel kept for
// it — route parameters, session, scope, what's to run at the end — is the copy's too, so it's read and set on
// the request it came from.
const ORIGINS = new WeakMap<Request, Request>();

export function setOrigin(copy: Request, request: Request) {
  ORIGINS.set(copy, originOf(request));
}

export function originOf(request: Request): Request {
  return ORIGINS.get(request) ?? request;
}

export function routeParameters(request: Request): Readonly<Record<string, string>> {
  return ROUTE_PARAMETERS.get(originOf(request)) ?? {};
}

export function setRouteParameters(request: Request, parameters: Readonly<Record<string, string>>) {
  const values = nullObject<string>();

  for(const [key, value] of Object.entries(parameters))
    if(key != "__proto__")
      values[key] = value;

  ROUTE_PARAMETERS.set(originOf(request), Object.freeze(values));
}

// What finds a request's signed-in user, for request.user(): bound by @coven-js/auth's AuthServiceProvider (H20).
export const USER_RESOLVER = bindingKey<UserResolver>("http.user-resolver");

// What finds the disks files are kept on, for `file.store()`: bound by @coven-js/storage's StorageServiceProvider (H67).
export const FILE_DISKS = bindingKey<FileDisks>("http.file-disks");

// The request being answered, and its container scope, through whatever it awaits (H20): the kernel runs each
// request in it, so Auth (and anything else) finds the request it's working for without being handed it —
// as Laravel's request() does, which PHP can, answering one request at a time.
const CURRENT = new AsyncLocalStorage<{ request: Request; scope: Container }>();
const SCOPES = new WeakMap<Request, Container>();

export function runWithRequest<TResult>(request: Request, scope: Container, callback: () => TResult): TResult {
  SCOPES.set(originOf(request), scope);

  return CURRENT.run({ request, scope }, callback);
}

// The request being answered, and its scope; undefined outside one.
export function currentRequest(): { request: Request; scope: Container } | undefined {
  return CURRENT.getStore();
}

// A request's container scope, once the kernel has given it one.
export function requestScope(request: Request): Container | undefined {
  return SCOPES.get(originOf(request));
}

// A request's session, which @coven-js/session's StartSession middleware sets and request.session() reads,
// kept here, as route parameters are.
const SESSIONS = new WeakMap<Request, RequestSession>();

export function requestSession(request: Request): RequestSession | undefined {
  return SESSIONS.get(originOf(request));
}

export function setRequestSession(request: Request, session: RequestSession) {
  SESSIONS.set(originOf(request), session);
}

// A cookie's name: an HTTP token, as Set-Cookie takes it.
const COOKIE_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

// A Set-Cookie header's value: the value encoded (parseCookies() decodes it), then its attributes. A cookie
// kept for no time at all, or less, is one the browser removes.
export function serialiseCookie(name: string, value: string, options: CookieOptions = {}): string {
  if(!COOKIE_NAME.test(name))
    throw new TypeError(`"${name}" can't be a cookie's name.`);

  const sameSite = options.sameSite ?? "lax";

  if(sameSite == "none" && !options.secure)
    throw new TypeError(`The cookie ${name} is SameSite=None, which browsers only keep when it's secure too.`);

  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path ?? "/"}`];

  if(options.minutes !== undefined) {
    const seconds = Math.max(Math.floor(options.minutes * 60), 0);

    parts.push(`Max-Age=${seconds}`, `Expires=${new Date(Date.now() + seconds * 1000).toUTCString()}`);
  }

  if(options.domain)
    parts.push(`Domain=${options.domain}`);

  if(options.secure)
    parts.push("Secure");

  if(options.httpOnly ?? true)
    parts.push("HttpOnly");

  parts.push(`SameSite=${sameSite[0]?.toUpperCase()}${sameSite.slice(1)}`);

  return parts.join("; ");
}

// The error handler a container has bound, or a default one, which logs to the console and shows a 500's
// details when the configuration's `app.debug` is true (H5, H6) — one for each configuration.
const DEFAULT_HANDLERS = new WeakMap<Config, ErrorHandler>();

export function errorHandlerOf(container: Container): ErrorHandler {
  if(container.has(ErrorHandler))
    return container.make(ErrorHandler);

  const config = container.has(Config) ? container.make(Config) : new Config();
  const handler = DEFAULT_HANDLERS.get(config) ?? new ErrorHandler({
    debug: config.get("app.debug") === true,
    // To the app's log (H27) when it's set one up — looked for as each error comes, so provider order doesn't matter.
    log: (error, context) => {
      if(container.has(LogManager))
        container.make(LogManager).channel().error(error instanceof Error ? error : String(error), context);
      else
        console.error(error);
    },
  });

  DEFAULT_HANDLERS.set(config, handler);

  return handler;
}

// What's to run once a request's response has gone (H4's terminable middleware), in the order added.
const TERMINATORS = new WeakMap<Request, (() => unknown)[]>();

export function onTerminate(request: Request, terminator: () => unknown) {
  const terminators = TERMINATORS.get(originOf(request)) ?? [];

  terminators.push(terminator);
  TERMINATORS.set(originOf(request), terminators);
}

export function terminatorsOf(request: Request): readonly (() => unknown)[] {
  return TERMINATORS.get(originOf(request)) ?? [];
}

// The temporary files a request's uploads were written to (H67), kept to be removed once the request has been answered.
const SPOOLS = new WeakMap<Request, Spool>();

export function setSpool(request: Request, spool: Spool) {
  SPOOLS.set(originOf(request), spool);
}

// Removes what a request's uploads left on disk: the kernel does it however the request ended.
export async function discardUploads(request: Request): Promise<void> {
  await SPOOLS.get(originOf(request))?.remove();
}

// The limits on a form with files, from `config("http.uploads")` (H67), each checked and given its default.
export function uploadLimitsOf(value: unknown): Required<UploadSettings> {
  const defaults: Required<UploadSettings> = { maxBytes: 20 * 1_048_576, memoryBytes: 1_048_576, maxFiles: 20, tempPath: join(tmpdir(), "coven-uploads") };

  if(value === undefined || value === null)
    return defaults;

  if(typeof value != "object" || Array.isArray(value))
    throw new Error("The http configuration's uploads must be an object: { maxBytes, memoryBytes, maxFiles, tempPath }.");

  const given = value as Record<string, unknown>;

  for(const name of Object.keys(given))
    if(!["maxBytes", "memoryBytes", "maxFiles", "tempPath"].includes(name))
      throw new Error(`The http configuration's uploads has no "${name}": maxBytes, memoryBytes, maxFiles and tempPath.`);

  const settings = { ...defaults };

  for(const name of ["maxBytes", "memoryBytes", "maxFiles"] as const) {
    const number = given[name];

    if(number === undefined || number === null)
      continue;

    if(typeof number != "number" || !Number.isSafeInteger(number) || number < 0)
      throw new Error(`The http configuration's uploads.${name} must be a whole number, 0 or more.`);

    settings[name] = number;
  }

  if(given.tempPath !== undefined && given.tempPath !== null) {
    if(typeof given.tempPath != "string" || given.tempPath === "" || !isAbsolute(given.tempPath))
      throw new Error("The http configuration's uploads.tempPath must be an absolute path, where a request's uploads are kept while it's answered.");

    settings.tempPath = given.tempPath;
  }

  return settings;
}

// An object with no prototype: a key from a request ("constructor", "toString") is only ever its own.
export function nullObject<TValue = unknown>(): Record<string, TValue> {
  return Object.create(null);
}

// Reads a request's body, up to `limit` bytes. A body its Content-Length says is too large is refused before
// a byte is read, and one that grows past the limit as it arrives is refused there; either way the rest
// isn't read, and the 413 closes the connection.
export function readBody(incoming: IncomingMessage, limit: number): Promise<Buffer> {
  const declared = Number(incoming.headers["content-length"]);

  if(Number.isFinite(declared) && declared > limit)
    return Promise.reject(tooLarge());

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;

    const settle = (error: Error | null) => {
      incoming.removeListener("data", onData);
      incoming.removeListener("end", onEnd);
      incoming.removeListener("error", onError);
      incoming.removeListener("close", onClose);

      if(error) {
        chunks.length = 0;
        incoming.pause();
        reject(error);
      } else {
        resolve(Buffer.concat(chunks, size));
      }
    };
    const onData = (chunk: Buffer) => {
      size += chunk.length;

      if(size > limit)
        settle(tooLarge());
      else
        chunks.push(chunk);
    };
    const onEnd = () => settle(null);
    const onError = (error: Error) => settle(error);
    // Closed before it ended: the client went away mid-body, and there's no one to answer or to report.
    const onClose = () => {
      if(!incoming.complete)
        settle(new HttpError(400, "Bad Request"));
    };

    incoming.on("data", onData);
    incoming.once("end", onEnd);
    incoming.once("error", onError);
    incoming.once("close", onClose);
  });
}

function tooLarge() {
  return new HttpError(413, "Payload Too Large", { headers: { connection: "close" } });
}

// The cookies a Cookie header gives, each decoded; the first of a name wins, as browsers send the most
// specific first.
export function parseCookies(header: string | undefined): Readonly<Record<string, string>> {
  const cookies = nullObject<string>();

  for(const part of header?.split(";") ?? []) {
    const separator = part.indexOf("=");
    const name = part.slice(0, separator).trim();

    if(separator < 1 || !name || name == "__proto__" || Object.hasOwn(cookies, name))
      continue;

    const raw = part.slice(separator + 1).trim();

    try {
      cookies[name] = decodeURIComponent(raw);
    } catch(error) {
      if(!(error instanceof URIError))
        throw error;

      cookies[name] = raw;
    }
  }

  return cookies;
}

// What a dot path ("lines.0.amount") reaches in input: own keys only, so nothing on a prototype.
export function dataGet(data: unknown, path: string): unknown {
  let value = data;

  for(const key of path.split(".")) {
    if(typeof value != "object" || value === null || !Object.hasOwn(value, key))
      return undefined;

    value = Reflect.get(value, key);
  }

  return value;
}

// Sets what a dot path reaches in `target`, making what's on the way: an array where the next key is an
// index, an object otherwise. For only(), which gives input nested as it was, as Laravel's does.
export function dataSet(target: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split(".");
  let current: object = target;

  if(keys.includes("__proto__"))
    return;

  keys.forEach((key, index) => {
    const next = keys[index + 1];

    if(next === undefined) {
      Reflect.set(current, key, value);
      return;
    }

    const existing: unknown = Reflect.get(current, key);

    if(typeof existing == "object" && existing !== null) {
      current = existing;
      return;
    }

    const made = /^\d+$/.test(next) ? [] : nullObject();

    Reflect.set(current, key, made);
    current = made;
  });
}

// Parsed JSON made safe to hand out: objects without prototypes and without `__proto__` keys, and everything
// frozen, so a handler reading input can't change it for the next.
export function safeValue(value: unknown, depth = 0): unknown {
  if(depth > MAX_DEPTH)
    throw new HttpError(400, "Bad Request");

  if(Array.isArray(value))
    return Object.freeze(value.map(item => safeValue(item, depth + 1)));

  if(typeof value != "object" || value === null || isUploadedFile(value))
    return value;

  const safe = nullObject();

  for(const [key, nested] of Object.entries(value))
    if(key != "__proto__")
      safe[key] = safeValue(nested, depth + 1);

  return Object.freeze(safe);
}

// What a handler gave back, as a response (H2): a Response as it is; bytes as themselves; a string as HTML;
// null or undefined as 204; anything else as JSON.
// What a handler or middleware gave back, as a Response: a JsonResource worked out for the request (H23), and
// resources within an object or array it gave (`{ user: new UserResource(user), roles: RoleResource.collection(roles) }`)
// worked out too (H55); the rest as toResponse() makes them.
export async function answerOf(value: unknown, request: Request): Promise<Response> {
  if(value instanceof JsonResource)
    return value.toResponse(request);

  if(typeof value == "object" && value !== null && !(value instanceof Response) && !(value instanceof Uint8Array))
    return toResponse(await resolved(value, request));

  return toResponse(value);
}

export function toResponse(value: unknown): Response {
  if(value instanceof Response)
    return value;

  if(value === null || value === undefined)
    return Response.noContent();

  if(typeof value == "string" || value instanceof Uint8Array)
    return new Response(value);

  return Response.json(value);
}

// The status an error from a package that can't depend on this one says it's answered with (a model not found
// is 404): a whole `httpStatus` from 400 to 599. Null for any other error.
export function httpStatusOf(error: unknown): number | null {
  const status: unknown = typeof error == "object" && error !== null ? Reflect.get(error, "httpStatus") : undefined;

  return typeof status == "number" && Number.isInteger(status) && status >= 400 && status <= 599 ? status : null;
}

// The request log's settings, from `config("logging.requests")` (H34), checked: off if there are none.
export function requestLogOf(value: unknown): RequestLogSettings {
  if(value === undefined || value === null)
    return { enabled: false, except: [], slow: null };

  if(typeof value != "object" || Array.isArray(value))
    throw new Error("The logging configuration's requests must be an object: { enabled, except, slow }.");

  const { enabled = false, except = [], slow = null } = value as Record<string, unknown>;

  if(typeof enabled != "boolean")
    throw new Error("The logging configuration's requests.enabled must be true or false.");

  if(!Array.isArray(except) || except.some((path) => typeof path != "string"))
    throw new Error("The logging configuration's requests.except must be a list of paths, each exact or ending in * for a prefix.");

  const milliseconds = slow === null || slow === "" || slow === 0 ? null : Number(slow);

  if(milliseconds !== null && (!Number.isFinite(milliseconds) || milliseconds < 0))
    throw new Error("The logging configuration's requests.slow must be the milliseconds a request takes to count as slow, or null for none.");

  return { enabled, except: except.filter((path): path is string => typeof path == "string"), slow: milliseconds };
}

// Whether a path is one the request log leaves out.
export function isExcluded(path: string, except: readonly string[]): boolean {
  return except.some((pattern) => pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path == pattern);
}

// One line for a request that's been answered (H34), if the app logs requests and has somewhere to: its method and path — never its query,
// which may hold a token — its status and how long it took, with the request's id and the client's address. The level follows the status.
export function logRequest(container: Container, settings: RequestLogSettings, request: Request, status: number, milliseconds: number): void {
  if(!settings.enabled || !container.has(LogManager) || isExcluded(request.path, settings.except))
    return;

  const logger = container.make(LogManager).channel();
  const level = status >= 500 ? "error" : status >= 400 ? "notice" : "info";
  const slow = settings.slow !== null && milliseconds >= settings.slow;
  const message = `${request.method} ${request.path} ${status} ${milliseconds}ms`;
  const context = { request: request.id, ip: request.ip()?.replace(/^::ffff:/, "") ?? null };

  logger.log(slow && (level == "info" || level == "notice") ? "warning" : level, message, slow ? { ...context, slow: true } : context);
}

// What boolean() reads as true and as false, in any case.
export const TRUE_TEXT = ["1", "true", "on", "yes"];

export const FALSE_TEXT = ["0", "false", "off", "no"];

// A query string's or a form's values: a key given more than once is an array.
export function gather(parameters: URLSearchParams): Record<string, QueryValue> {
  const values = nullObject<QueryValue>();

  for(const [key, value] of parameters) {
    const current = values[key];

    if(key == "__proto__")
      continue;

    if(current === undefined)
      values[key] = value;
    else if(typeof current == "string")
      values[key] = [current, value];
    else
      current.push(value);
  }

  return values;
}

// A JSON body's values: an object's, or an array's by index; anything else isn't input.
export function jsonValues(bytes: Buffer): Record<string, unknown> {
  let parsed: unknown;

  try {
    parsed = JSON.parse(bytes.toString("utf8"));
  } catch(error) {
    if(error instanceof SyntaxError)
      throw new HttpError(400, "Bad Request");

    throw error;
  }

  const safe = safeValue(parsed);

  if(typeof safe != "object" || safe === null)
    throw new HttpError(400, "Bad Request");

  return Object.assign(nullObject(), safe);
}

// A status a handler can answer with: 200 to 599 (1xx are node:http's own).
export function validateStatus(status: number): void {
  if(!Number.isInteger(status) || status < 200 || status > 599)
    throw new RangeError("status must be an integer between 200 and 599.");
}

// What a file's type is by its extension, for a download; bytes of a kind not listed are `application/octet-stream`.
const MIME_TYPES: Readonly<Record<string, string>> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  json: "application/json; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  html: "text/html; charset=utf-8",
  zip: "application/zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
};

export function mimeOf(filename: string): string {
  return MIME_TYPES[filename.slice(filename.lastIndexOf(".") + 1).toLowerCase()] ?? "application/octet-stream";
}

// A Content-Disposition for a file (RFC 6266): `attachment`, or `inline` to show in the browser, with the name twice — in ASCII for what can't read the second (accents
// dropped, the rest an underscore) and in UTF-8 (RFC 5987) as it is. Quotes, slashes, semicolons and line breaks are taken out of a name, so one can't end the header or
// name a path.
export function dispositionOf(filename: string, inline: boolean): string {
  const clean = filename.replace(/[\u0000-\u001F\u007F"\\/;]/g, "").trim() || "download";
  const ascii = clean.normalize("NFKD").replace(/[\u0300-\u036F]/g, "").replace(/[^\x20-\x7E]/g, "_");
  const utf8 = encodeURIComponent(clean).replace(/['()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);

  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

// What `config("http")` says (H42): `maxBodyBytes`, `trustedProxies` and `timeouts`, each checked — a wrong one is an error naming it, at boot, not a surprise in production.
export function httpSettingsOf(value: unknown): { maxBodyBytes?: number; trustedProxies?: ProxySetting; timeouts: HttpTimeouts; uploads?: UploadSettings } {
  if(value === undefined || value === null)
    return { timeouts: {} };

  if(typeof value != "object" || Array.isArray(value))
    throw new Error("The http configuration must be an object: config/http.ts's default export.");

  const { maxBodyBytes, trustedProxies, timeouts = {}, uploads } = value as Record<string, unknown>;
  const settings: { maxBodyBytes?: number; trustedProxies?: ProxySetting; timeouts: HttpTimeouts; uploads?: UploadSettings } = { timeouts: {} };

  if(uploads !== undefined)
    settings.uploads = uploadLimitsOf(uploads);

  if(maxBodyBytes !== undefined) {
    if(typeof maxBodyBytes != "number" || !Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 0)
      throw new Error("The http configuration's maxBodyBytes must be a whole number of bytes, 0 or more.");

    settings.maxBodyBytes = maxBodyBytes;
  }

  if(trustedProxies !== undefined && trustedProxies !== null && trustedProxies !== "" && !(Array.isArray(trustedProxies) && trustedProxies.length == 0)) {
    const list = typeof trustedProxies == "string" ? (trustedProxies == "*" ? "*" : trustedProxies.split(",").map(entry => entry.trim()).filter(Boolean)) : trustedProxies;

    if(list !== "*" && (!Array.isArray(list) || list.some(entry => typeof entry != "string")))
      throw new Error('The http configuration\'s trustedProxies must be "*", or a list of addresses and subnets: ["127.0.0.1", "10.0.0.0/8", "loopback"].');

    settings.trustedProxies = list as ProxySetting;
  }

  if(typeof timeouts != "object" || timeouts === null || Array.isArray(timeouts))
    throw new Error("The http configuration's timeouts must be an object.");

  for(const [name, given] of Object.entries(timeouts as Record<string, unknown>)) {
    if(!["headers", "request", "keepAlive", "shutdown", "maxHeaderBytes"].includes(name))
      throw new Error(`The http configuration's timeouts has no "${name}": headers, request, keepAlive, shutdown (milliseconds) and maxHeaderBytes.`);

    const number = given === undefined || given === null || given === "" ? undefined : Number(given);

    if(number !== undefined && (!Number.isFinite(number) || number < 0))
      throw new Error(`The http configuration's timeouts.${name} must be a number, 0 or more.`);

    if(number !== undefined)
      (settings.timeouts as Record<string, number>)[name] = number;
  }

  return settings;
}

