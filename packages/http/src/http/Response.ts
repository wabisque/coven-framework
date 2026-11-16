import type { OutgoingHttpHeaders, ServerResponse } from "node:http";

type HeaderValue = string | number | readonly string[];

export interface ResponseOptions {
  headers?: OutgoingHttpHeaders;
  status?: number;
}

export default class Response {
  private readonly values = new Map<string, HeaderValue>();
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

  status(): number;
  status(status: number): this;
  status(status?: number): number | this {
    if(status === undefined)
      return this.statusCode;

    validateStatus(status);
    this.statusCode = status;

    return this;
  }

  header(name: string): HeaderValue | undefined;
  header(name: string, value: HeaderValue): this;
  header(name: string, value?: HeaderValue): HeaderValue | undefined | this {
    const normalized = name.toLowerCase();

    if(value === undefined)
      return this.values.get(normalized);

    this.values.set(normalized, value);

    if(normalized == "content-type")
      this.addCharset();

    return this;
  }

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

    outgoing.end(requestMethod?.toUpperCase() == "HEAD" || noBody ? undefined : content);
  }

  static json(value: unknown, status = 200): Response {
    const body = JSON.stringify(value);

    if(body === undefined)
      throw new TypeError("The value cannot be serialized as JSON.");

    return new Response(body, {
      status,
      headers: { "content-type": "application/json; charset=utf-8" }
    });
  }

  static noContent(): Response {
    return new Response(null, { status: 204 });
  }

  static redirect(url: string, status = 302): Response {
    return new Response("", { status, headers: { location: url } });
  }

  private addCharset(): void {
    const contentType = this.values.get("content-type");

    if(typeof contentType != "string" || /;\s*charset=/i.test(contentType))
      return;

    const type = contentType.split(";", 1)[0]?.trim().toLowerCase();

    if(type?.startsWith("text/") || type == "application/json" || type?.endsWith("+json"))
      this.values.set("content-type", `${contentType}; charset=utf-8`);
  }
}

function validateStatus(status: number): void {
  if(!Number.isInteger(status) || status < 200 || status > 599)
    throw new RangeError("status must be an integer between 200 and 599.");
}
