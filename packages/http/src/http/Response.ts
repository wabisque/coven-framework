import { readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { basename } from "node:path";
import type { CookieOptions, HeaderValue, ResponseOptions } from "#http";
import { dispositionOf, mimeOf, serialiseCookie, validateStatus } from "#internal/http";

// A response (H2): a status, headers and a body — text, bytes or none. A text body is HTML unless its headers
// say otherwise, bytes are `application/octet-stream`, and text and JSON types get `charset=utf-8`.
// Content-Length is worked out as it's sent.
export default class Response {
  private readonly values = new Map<string, HeaderValue>();
  // The cookies it sets, by name: each one's value, and its Set-Cookie header's.
  private readonly cookieValues = new Map<string, { value: string; header: string }>();
  private statusCode: number;
  private readonly body: string | Uint8Array | null;

  constructor(body: string | Uint8Array | null = null, options: ResponseOptions = {}) {
    this.body = body;
    this.statusCode = options.status ?? 200;
    validateStatus(this.statusCode);

    for(const [name, value] of Object.entries(options.headers ?? {}))
      if(value !== undefined)
        this.values.set(name.toLowerCase(), value);

    if(body !== null && !this.values.has("content-type"))
      this.values.set("content-type", typeof body == "string" ? "text/html; charset=utf-8" : "application/octet-stream");

    this.addCharset();
  }

  // The status, or, given one, sets it (200 to 599) and gives the response back, to chain.
  status(): number;
  status(status: number): this;
  status(status?: number): number | this {
    if(status === undefined)
      return this.statusCode;

    validateStatus(status);
    this.statusCode = status;

    return this;
  }

  // A header, whatever the case of its name, or, given a value, sets it and gives the response back.
  header(name: string): HeaderValue | undefined;
  header(name: string, value: HeaderValue): this;
  header(name: string, value?: HeaderValue): HeaderValue | undefined | this {
    const normalised = name.toLowerCase();

    if(value === undefined)
      return this.values.get(normalised);

    this.values.set(normalised, value);

    if(normalised == "content-type")
      this.addCharset();

    return this;
  }

  // A cookie it sets, or, given a value, sets it (`minutes` to keep it; see CookieOptions) and gives the
  // response back. A cookie set again replaces the one set before.
  cookie(name: string): string | undefined;
  cookie(name: string, value: string, options?: CookieOptions): this;
  cookie(name: string, value?: string, options: CookieOptions = {}): string | undefined | this {
    if(value === undefined)
      return this.cookieValues.get(name)?.value;

    this.cookieValues.set(name, { value, header: serialiseCookie(name, value, options) });

    return this;
  }

  // Tells the browser to remove a cookie: set empty, and kept for no time. Its path and domain are those it
  // was set with.
  withoutCookie(name: string, options: Pick<CookieOptions, "path" | "domain"> = {}): this {
    this.cookieValues.set(name, { value: "", header: serialiseCookie(name, "", { ...options, minutes: 0 }) });

    return this;
  }

  // The Set-Cookie headers it sends: any set as a header, then those cookie() set.
  setCookies(): string[] {
    const set = this.values.get("set-cookie");
    const headers = set === undefined ? [] : Array.isArray(set) ? [...set] : [String(set)];

    return [...headers, ...[...this.cookieValues.values()].map(cookie => cookie.header)];
  }

  // Writes the response to node:http's. A 1xx, 204 or 304 has no body and no Content-Length; a HEAD request
  // gets the Content-Length its GET would, and no body.
  send(outgoing: ServerResponse, requestMethod?: string): void {
    const content = this.body === null
      ? Buffer.alloc(0)
      : typeof this.body == "string" ? Buffer.from(this.body, "utf8") : Buffer.from(this.body);
    const noBody = this.statusCode < 200 || this.statusCode == 204 || this.statusCode == 304;

    outgoing.statusCode = this.statusCode;

    if(noBody)
      this.values.delete("content-length");
    else if(!this.values.has("content-length"))
      this.values.set("content-length", content.length);

    for(const [name, value] of this.values)
      outgoing.setHeader(name, value);

    if(this.cookieValues.size > 0)
      outgoing.setHeader("set-cookie", this.setCookies());

    outgoing.end(requestMethod?.toUpperCase() == "HEAD" || noBody ? undefined : content);
  }

  // A value as JSON; one JSON can't write (a function, undefined) is a TypeError.
  static json(value: unknown, status = 200, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    const body = JSON.stringify(value);

    if(body === undefined)
      throw new TypeError("The value cannot be serialised as JSON.");

    return new Response(body, {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...headers },
    });
  }

  // A response of a body, a status and headers, as Laravel's `response($content, $status, $headers)`.
  static make(body: string | Uint8Array | null = "", status = 200, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return new Response(body, { status, headers });
  }

  // A file on disk (H50), as Laravel's `response()->file()`: shown in the browser where it can be (`inline`, unless `inline: false` makes it a download), named by its own name unless `name`
  // says, its type from the name's extension unless `type` says. Read whole, so for what fits in memory; a missing file is the error `readFile` gives.
  static async file(path: string, options: { name?: string; type?: string; inline?: boolean } = {}): Promise<Response> {
    return Response.download(await readFile(path), options.name ?? basename(path), { ...options.type === undefined ? {} : { type: options.type }, inline: options.inline ?? true });
  }

  // A file for the browser to save (H41), as Laravel's `response()->download()`: its bytes or text, and the name it's saved under — its type from the name's extension (`.xlsx`,
  // `.pdf`, `.csv`), unless `type` says; `inline` shows it in the browser instead where it can. Not kept by shared caches, and not for the browser to guess a type of.
  static download(content: string | Uint8Array, filename: string, options: { type?: string; inline?: boolean } = {}): Response {
    return new Response(content, {
      headers: {
        "content-type": options.type ?? mimeOf(filename),
        "content-disposition": dispositionOf(filename, options.inline ?? false),
        "cache-control": "private, no-cache",
        "x-content-type-options": "nosniff",
      },
    });
  }

  // 204, with no body.
  static noContent(headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return new Response(null, { status: 204, headers });
  }

  // A redirect to `url`; a URL with a line break in it is refused by node:http when it's sent.
  static redirect(url: string, status = 302, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response {
    return new Response("", { status, headers: { ...headers, location: url } });
  }

  // Adds `charset=utf-8` to a text or JSON Content-Type without one.
  private addCharset(): void {
    const contentType = this.values.get("content-type");

    if(typeof contentType != "string" || /;\s*charset=/i.test(contentType))
      return;

    const type = contentType.split(";", 1)[0]?.trim().toLowerCase();

    if(type?.startsWith("text/") || type == "application/json" || type?.endsWith("+json"))
      this.values.set("content-type", `${contentType}; charset=utf-8`);
  }
}

