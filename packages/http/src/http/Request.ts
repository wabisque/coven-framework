import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import HttpError from "#http/HttpError";
import { dataGet, parseCookies, readBody, safeValue } from "#internal/http";

type QueryValue = string | string[];

const emptyData = (): Record<string, unknown> => Object.create(null);

export default class Request {
  readonly method;
  readonly path;
  readonly url;
  private readonly incoming;
  private readonly queryValues: Record<string, QueryValue> = Object.create(null);
  private bodyValues: Record<string, unknown> = emptyData();
  private routeValues: Record<string, string> = Object.create(null);
  private loaded = false;
  private loading: Promise<void> | null = null;

  constructor(incoming: IncomingMessage) {
    this.incoming = incoming;
    this.method = incoming.method ?? "GET";
    this.url = new URL(incoming.url ?? "/", "http://localhost");
    this.path = this.url.pathname;

    for(const [key, value] of this.url.searchParams) {
      const current = this.queryValues[key];

      if(current === undefined)
        this.queryValues[key] = value;
      else if(typeof current == "string")
        this.queryValues[key] = [current, value];
      else
        current.push(value);
    }
  }

  header(name: string): string | string[] | undefined {
    return this.incoming.headers[name.toLowerCase()];
  }

  headers(): IncomingHttpHeaders {
    return this.incoming.headers;
  }

  query(): Readonly<Record<string, QueryValue>>;
  query(key: string): QueryValue | undefined;
  query<TFallback>(key: string, fallback: TFallback): QueryValue | TFallback;
  query(key?: string, fallback?: unknown): unknown {
    if(key === undefined)
      return this.queryValues;

    return this.queryValues[key] ?? fallback;
  }

  input(): Record<string, unknown>;
  input(key: string): unknown;
  input<TFallback>(key: string, fallback: TFallback): unknown | TFallback;
  input(key?: string, fallback?: unknown): unknown {
    const values = this.all();

    if(key === undefined)
      return values;

    const value = dataGet(values, key);

    return value === undefined ? fallback : value;
  }

  all(): Record<string, unknown> {
    const values = emptyData();

    for(const [key, value] of Object.entries(this.queryValues))
      values[key] = value;

    for(const [key, value] of Object.entries(this.bodyValues))
      values[key] = value;

    return values;
  }

  only(...keys: string[]): Record<string, unknown> {
    const values = this.all();
    const selected = emptyData();

    for(const key of keys) {
      const value = dataGet(values, key);

      if(value !== undefined)
        selected[key] = value;
    }

    return selected;
  }

  string(key: string, fallback = ""): string {
    const value = this.input(key);

    if(typeof value == "string")
      return value;
    if(typeof value == "number" || typeof value == "boolean")
      return String(value);

    return fallback;
  }

  integer(key: string, fallback = 0): number {
    const value = this.input(key);

    if(typeof value == "number")
      return Number.isSafeInteger(value) ? value : fallback;
    if(typeof value == "string" && /^[-+]?\d+$/.test(value.trim())) {
      const parsed = Number(value);

      return Number.isSafeInteger(parsed) ? parsed : fallback;
    }

    return fallback;
  }

  boolean(key: string, fallback = false): boolean {
    const value = this.input(key);

    if(typeof value == "boolean")
      return value;
    if(value === 1 || value === "1")
      return true;
    if(value === 0 || value === "0")
      return false;
    if(typeof value == "string") {
      const normalized = value.toLowerCase();

      if(["true", "on", "yes"].includes(normalized))
        return true;
      if(["false", "off", "no"].includes(normalized))
        return false;
    }

    return fallback;
  }

  has(key: string): boolean {
    return this.input(key) !== undefined;
  }

  cookie(name: string): string | undefined {
    return parseCookies(this.header("cookie"))[name];
  }

  route(name: string): string | undefined {
    return this.routeValues[name];
  }

  ip(): string | undefined {
    return this.incoming.socket.remoteAddress;
  }

  expectsJson(): boolean {
    const accept = this.header("accept");

    return typeof accept == "string" && /(?:application|text)\/(?:[^,;]+\+)?json\b/i.test(accept);
  }

  async load(maxBodyBytes = 1_048_576): Promise<void> {
    if(this.loaded)
      return;
    if(this.loading) {
      await this.loading;
      return;
    }

    if(!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 0)
      throw new RangeError("maxBodyBytes must be a non-negative safe integer.");

    this.loading = this.loadBody(maxBodyBytes);
    await this.loading;
  }

  setRouteParameters(parameters: Readonly<Record<string, string>>): void {
    const values: Record<string, string> = Object.create(null);

    for(const [key, value] of Object.entries(parameters))
      if(key != "__proto__")
        values[key] = value;

    this.routeValues = values;
  }

  private async loadBody(maxBodyBytes: number): Promise<void> {
    const bytes = await readBody(this.incoming, maxBodyBytes);
    const header = this.header("content-type");
    const contentType = typeof header == "string" ? header.split(";", 1)[0]?.trim().toLowerCase() : undefined;

    if(contentType == "application/json" || contentType?.endsWith("+json")) {
      if(bytes.length == 0) {
        this.bodyValues = emptyData();
      } else {
        let parsed: unknown;

        try {
          parsed = JSON.parse(bytes.toString("utf8"));
        } catch(error) {
          if(error instanceof SyntaxError)
            throw new HttpError(400, "Bad Request");

          throw error;
        }

        this.bodyValues = objectValues(safeValue(parsed));
      }
    } else if(contentType == "application/x-www-form-urlencoded") {
      this.bodyValues = formValues(new URLSearchParams(bytes.toString("utf8")));
    } else if(bytes.length > 0) {
      throw new HttpError(415, "Unsupported Media Type");
    }

    this.loaded = true;
  }
}

function objectValues(value: unknown): Record<string, unknown> {
  if(typeof value != "object" || value === null || Array.isArray(value))
    return emptyData();

  const values = emptyData();

  for(const [key, nested] of Object.entries(value))
    values[key] = nested;

  return values;
}

function formValues(parameters: URLSearchParams): Record<string, unknown> {
  const values = emptyData();

  for(const [key, value] of parameters) {
    if(key == "__proto__")
      continue;

    const current = values[key];

    if(current === undefined)
      values[key] = value;
    else if(typeof current == "string")
      values[key] = [current, value];
    else if(Array.isArray(current))
      current.push(value);
  }

  return values;
}
