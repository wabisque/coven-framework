import { randomBytes } from "node:crypto";
import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import type { Checked, Rules, Validated, ValidatorOptions } from "@coven-js/validation";
import { validate } from "@coven-js/validation";
import type { QueryValue, RequestSession, RequestUser, UploadSettings } from "#http";
import HttpError from "#http/HttpError";
import TrustedProxies from "#http/TrustedProxies";
import type UploadedFile from "#http/UploadedFile";
import { dataGet, dataSet, nullObject, parseCookies, originOf, readBody, requestScope, requestSession, routeParameters, safeValue, setOrigin, setSpool, uploadLimitsOf, USER_RESOLVER, FALSE_TEXT, TRUE_TEXT, gather, jsonValues } from "#internal/http";
import { boundaryOf, readMultipart, Spool } from "#internal/multipart";
import { isUploadedFile } from "@coven-js/validation/internal/files";

// A request (H2), over node:http's IncomingMessage, with Laravel's conveniences. Its body is read before the
// handler runs (load(), which the kernel awaits), so reading input is synchronous. Input is `unknown`: the
// typed getters (string(), integer(), boolean()) read what they can, and validation (H7) types the rest.
// `TField` is the names of the input's fields: any, for a request, and a form request's (H50) are the fields of its rules, so `input("emial")` is an error.
export default class Request<TField extends string = string> {
  readonly method: string;
  readonly path: string;
  // What names this request in the log and the response (H34): the `X-Request-Id` it came with, from a proxy or a client, if it's
  // short and plain; otherwise one made for it. An error's record and the request's own line have it, so they can be found together.
  readonly id: string;
  readonly url: URL;
  private readonly incoming: IncomingMessage;
  private readonly queryValues: Readonly<Record<string, QueryValue>>;
  // The query with the body over it, made once the body is read: what input() and all() read.
  private values: Readonly<Record<string, unknown>>;
  private loading: Promise<void> | null = null;
  private proxies: TrustedProxies | null = null;

  // Made from node:http's IncomingMessage, or from another request (H24): a form request is a copy of the one
  // the route matched, with its input, and its route parameters, session and scope, which stay that request's.
  constructor(incoming: IncomingMessage | Request) {
    if(incoming instanceof Request) {
      this.incoming = incoming.incoming;
      this.method = incoming.method;
      this.url = incoming.url;
      this.path = incoming.path;
      this.id = incoming.id;
      this.queryValues = incoming.queryValues;
      this.values = incoming.values;
      this.proxies = incoming.proxies;
      setOrigin(this, incoming);
      return;
    }

    this.incoming = incoming;
    this.method = incoming.method ?? "GET";
    // The URL against a fixed origin: `incoming.url` is only the path and query, and Host is the client's say.
    this.url = new URL(incoming.url ?? "/", "http://localhost");
    this.path = this.url.pathname;
    const given = incoming.headers["x-request-id"];

    this.id = typeof given == "string" && /^[A-Za-z0-9._-]{1,64}$/.test(given) ? given : randomBytes(6).toString("hex");
    this.queryValues = Object.freeze(gather(this.url.searchParams));
    this.values = this.queryValues;
  }

  // A header, whatever the case of its name; a header sent more than once (set-cookie) is an array.
  header(name: string): string | string[] | undefined {
    return this.incoming.headers[name.toLowerCase()];
  }

  headers(): IncomingHttpHeaders {
    return this.incoming.headers;
  }

  // The query string's values, flat: a key given more than once is an array (`?tag=a&tag=b`).
  query(): Readonly<Record<string, QueryValue>>;
  query(key: string): QueryValue | undefined;
  query<TFallback>(key: string, fallback: TFallback): QueryValue | TFallback;
  query(key?: string, fallback?: unknown): unknown {
    if(key === undefined)
      return this.queryValues;

    return this.queryValues[key] ?? fallback;
  }

  // Input — the body over the query, as Laravel's — by a dot path (`input("lines.0.amount")`), or all of it.
  input(): Readonly<Record<string, unknown>>;
  input(key: Field<TField>): unknown;
  input(key: Field<TField>, fallback: unknown): unknown;
  input(key?: string, fallback?: unknown): unknown {
    if(key === undefined)
      return this.values;

    const value = dataGet(this.values, key);

    return value === undefined ? fallback : value;
  }

  // All the input, as a new object (its nested values are frozen).
  all(): Record<string, unknown> {
    return Object.assign(nullObject(), this.values);
  }

  // The input at those dot paths, nested as it was: `only("lines.0.amount")` is `{ lines: [{ amount }] }`.
  only(...keys: Field<TField>[]): Record<string, unknown> {
    const selected = nullObject();

    for(const key of keys) {
      const value = dataGet(this.values, key);

      if(value !== undefined)
        dataSet(selected, key, value);
    }

    return selected;
  }

  // Input as a string: a string, or a number or boolean written as one; the fallback otherwise.
  string(key: Field<TField>, fallback = ""): string {
    const value = this.input(key);

    if(typeof value == "string")
      return value;

    if(typeof value == "number" || typeof value == "boolean")
      return String(value);

    return fallback;
  }

  // Input as a whole number: a safe integer, or a string of digits that makes one; the fallback otherwise.
  integer(key: Field<TField>, fallback = 0): number {
    const value = this.input(key);
    const number = typeof value == "string" && /^[-+]?\d+$/.test(value.trim()) ? Number(value) : value;

    return typeof number == "number" && Number.isSafeInteger(number) ? number : fallback;
  }

  // Input as a boolean, as a form sends one: true, 1, "1", "true", "on", "yes"; false, 0, "0", "false", "off",
  // "no"; the fallback otherwise.
  boolean(key: Field<TField>, fallback = false): boolean {
    const value = this.input(key);
    const text = typeof value == "string" ? value.toLowerCase() : null;

    if(value === true || value === 1 || (text !== null && TRUE_TEXT.includes(text)))
      return true;

    if(value === false || value === 0 || (text !== null && FALSE_TEXT.includes(text)))
      return false;

    return fallback;
  }

  // Adds to the input, or changes it, as Laravel's merge(): a form request's prepareForValidation() tidying
  // what's sent before it's validated (H24). Only this request's input changes, not the body as it came.
  merge(values: Readonly<Record<string, unknown>>): this {
    this.values = Object.freeze(Object.assign(nullObject(), this.values, safeValue(values)));

    return this;
  }

  // A file the form sent, by its field's name (the first, if several): `request.file("photo")`, as Laravel's; null if there's none (or the field isn't a file).
  file(key: Field<TField>): UploadedFile | null {
    return this.files(key)[0] ?? null;
  }

  // The files a field sent: one, several (`<input type="file" multiple>`), or none.
  files(key: Field<TField>): UploadedFile[] {
    const value = this.input(key);

    return (Array.isArray(value) ? value : [value]).filter((item): item is UploadedFile => isUploadedFile(item));
  }

  // Whether the field sent a file.
  hasFile(key: Field<TField>): boolean {
    return this.files(key).length > 0;
  }

  // Whether the input has the dot path, null included, as Laravel's has().
  has(key: Field<TField>): boolean {
    return this.input(key) !== undefined;
  }

  // Validates the input — the body over the query — against Laravel's rules (H7): the validated data, typed
  // from the rules, or a ValidationError, answered with 422 and each failing field's messages.
  // `const { email } = await request.validate({ email: "required|email|max:255" })`.
  validate<const TRules extends Rules>(rules: TRules & Checked<TRules>, options: ValidatorOptions = {}): Promise<Validated<TRules>> {
    return validate<TRules>(this.values, rules, options);
  }

  cookie(name: string): string | undefined {
    return this.cookies()[name];
  }

  // Every cookie the request sent, each decoded.
  cookies(): Readonly<Record<string, string>> {
    const header = this.header("cookie");

    return parseCookies(Array.isArray(header) ? header.join("; ") : header);
  }

  // The request's session (@coven-js/session), which its route's StartSession middleware started.
  session(): RequestSession {
    const session = requestSession(this);

    if(session === undefined)
      throw new Error(`${this.method} ${this.path} has no session: its route needs the StartSession middleware.`);

    return session;
  }

  // The signed-in user (H20), as the default guard of @coven-js/auth finds them — read once a request, then
  // kept — or null when no one's signed in, or the app has no authentication.
  async user(): Promise<RequestUser | null> {
    const scope = requestScope(this);

    return scope?.has(USER_RESOLVER) ? scope.make(USER_RESOLVER)(this) : null;
  }

  // Whether the request has a session: whether StartSession ran for it.
  hasSession(): boolean {
    return requestSession(this) !== undefined;
  }

  // A route parameter (`{invoice}`), once the router has matched the request (H3).
  route(name: string): string | undefined {
    return routeParameters(this)[name];
  }

  // Says which proxies to believe about the client (H42); the kernel does it for each request.
  trust(proxies: TrustedProxies | null): void {
    this.proxies = proxies;
  }

  // The client's address: the connection's own, unless it came from a trusted proxy, and then the address in `X-Forwarded-For` nearest the server that isn't a trusted proxy's
  // (a client can add to the left of the chain, never to the right). An IPv4 address is plain (`1.2.3.4`, not `::ffff:1.2.3.4`).
  ip(): string | undefined {
    const chain = this.ips();
    let at = chain.length - 1;

    while(this.proxies && at > 0 && this.proxies.trusts(chain[at]))
      at--;

    return chain[at];
  }

  // Every address the request came through: what a trusted proxy's `X-Forwarded-For` lists, the client first as far as the chain says, then the connection's own. Without a trusted
  // proxy, only the connection's: the header is the client's say, and is ignored.
  ips(): string[] {
    const socket = TrustedProxies.plain(this.incoming.socket.remoteAddress);
    const chain: string[] = [];

    if(this.proxies?.trusts(socket)) {
      const given = this.header("x-forwarded-for");

      for(const part of (Array.isArray(given) ? given.join(",") : given ?? "").split(",")) {
        const plain = TrustedProxies.plain(part);

        if(plain)
          chain.push(plain);
      }
    }

    if(socket)
      chain.push(socket);

    return chain;
  }

  // `https` if the request came by TLS, or by a trusted proxy that says it did (`X-Forwarded-Proto`); `http` otherwise.
  scheme(): "http" | "https" {
    if((this.incoming.socket as { encrypted?: boolean }).encrypted)
      return "https";

    if(this.proxies?.trusts(this.incoming.socket.remoteAddress)) {
      const proto = this.header("x-forwarded-proto");
      const first = (Array.isArray(proto) ? proto[0] : proto)?.split(",")[0]?.trim().toLowerCase();

      return first == "https" ? "https" : "http";
    }

    return "http";
  }

  secure(): boolean {
    return this.scheme() == "https";
  }

  // The host the client asked for: `Host`, or, from a trusted proxy, `X-Forwarded-Host`. What's neither a hostname nor an address with a port is left out.
  host(): string | undefined {
    const forwarded = this.proxies?.trusts(this.incoming.socket.remoteAddress) ? this.header("x-forwarded-host") : undefined;
    const given = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim() ?? this.header("host");
    const host = Array.isArray(given) ? given[0] : given;

    return host && /^(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(:\d{1,5})?$/i.test(host) ? host.toLowerCase() : undefined;
  }

  // Where the client says it is: `https://ledger.example`.
  origin(): string | undefined {
    const host = this.host();

    return host ? `${this.scheme()}://${host}` : undefined;
  }

  // Whether the client asked for JSON (`Accept: application/json`, or a `+json` type).
  expectsJson(): boolean {
    const accept = this.header("accept");

    return typeof accept == "string" && /(?:application|text)\/(?:[^,;]+\+)?json\b/i.test(accept);
  }

  // Reads the body, once, up to `maxBodyBytes`: JSON (`application/json`, or a `+json` type), a form
  // (`application/x-www-form-urlencoded`), or a form with files (`multipart/form-data`, H67, up to `uploads`). Empty JSON is `{}`; a JSON array is its items by index
  // (`input("0.amount")`), as Laravel's; JSON that doesn't parse, or isn't an object or array, is 400; any
  // other type of body, 415; more than the limit, 413.
  load(maxBodyBytes = 1_048_576, uploads?: UploadSettings): Promise<void> {
    if(!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 0)
      throw new RangeError("maxBodyBytes must be a non-negative safe integer.");

    this.loading ??= this.loadBody(maxBodyBytes, uploadLimitsOf(uploads));

    return this.loading;
  }

  private async loadBody(maxBodyBytes: number, uploads: Required<UploadSettings>) {
    const origin = originOf(this);

    // A copy's body is its origin's, read once, there.
    if(origin !== this) {
      await origin.load(maxBodyBytes);
      this.values = Object.freeze(Object.assign(nullObject(), origin.values, this.values));
      return;
    }

    const given = this.header("content-type");
    const boundary = boundaryOf(typeof given == "string" ? given : undefined);

    // A form with files is read as it arrives; it isn't held whole as the others are.
    if(boundary !== undefined) {
      if(boundary === null)
        throw new HttpError(400, "Bad Request");

      const spool = new Spool(uploads.tempPath);

      setSpool(this, spool);

      const fields = await readMultipart(this.incoming, boundary, { maxBytes: uploads.maxBytes, maxFieldBytes: maxBodyBytes, maxFiles: uploads.maxFiles, memoryBytes: uploads.memoryBytes, tempPath: uploads.tempPath }, spool);

      for(const [key, value] of Object.entries(fields))
        if(Array.isArray(value))
          fields[key] = Object.freeze(value);

      this.values = Object.freeze(Object.assign(nullObject(), this.queryValues, fields));
      return;
    }

    const bytes = await readBody(this.incoming, maxBodyBytes);
    const header = this.header("content-type");
    const type = typeof header == "string" ? header.split(";", 1)[0]?.trim().toLowerCase() : undefined;
    let body: Record<string, unknown>;

    if(type == "application/json" || type?.endsWith("+json"))
      body = bytes.length == 0 ? nullObject() : jsonValues(bytes);
    else if(type == "application/x-www-form-urlencoded")
      body = gather(new URLSearchParams(bytes.toString("utf8")));
    else if(bytes.length > 0)
      throw new HttpError(415, "Unsupported Media Type");
    else
      body = nullObject();

    this.values = Object.freeze(Object.assign(nullObject(), this.queryValues, body));
  }
}


// A field's name or a dot path into it.
type Field<TField extends string> = TField | `${TField}.${string}`;
