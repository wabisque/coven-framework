import { type IncomingHttpHeaders } from 'node:http';
import { DataBag, sanitizeHttpPath } from '@ighx/util';
import type { HttpMethod, ServerMessage } from '#!';
import { type Application } from '#core';
import { type Response } from '#response';
import { type RouteMatch } from '#routing';

export default class Request {
  readonly app: Application;
  readonly cache: DataBag;
  readonly headers: Readonly<IncomingHttpHeaders>;
  readonly input: DataBag;
  readonly method: HttpMethod;
  readonly params: DataBag;
  readonly path: string;
  readonly query: DataBag;
  readonly route: RouteMatch;
  readonly search: string;
  readonly url: string;

  private readonly iBody: Buffer;

  get acceptsJson(): boolean {
    return this.headers['accept']?.includes('application/json') ?? false;
  }

  get all(): Record<string, any> {
    return {
      ...this.params.all,
      ...this.query.all,
      ...this.input.all,
    };
  }

  get body(): Buffer {
    return Buffer.from(this.iBody);
  }

  get content(): string {
    return this.iBody.toString(this.encoding).trim();
  }

  get encoding(): BufferEncoding {
    return (this.headers['content-encoding'] as BufferEncoding) || 'utf8';
  }

  get isAjax(): boolean {
    return this.headers['x-requested-with']?.includes('XMLHttpRequest') ?? false;
  }

  get isJson(): boolean {
    return this.headers['content-type']?.includes('application/json') ?? false;
  }

  constructor(app: Application, message: ServerMessage, route: RouteMatch) {
    this.app = app;
    this.method = message.method;
    this.headers = message.headers;
    this.iBody = message.body;
    this.route = route;

    const url = new URL(message.url, 'file://');

    this.path = sanitizeHttpPath(url.pathname, { decode: true, absolute: true });
    this.search = url.search;
    this.url = this.path + this.search;

    this.params = new DataBag(this.route?.params);
    this.cache = new DataBag;
    this.input = new DataBag;
    this.query = new DataBag;
  }

  except(...keys: string[]): Record<string, any> {
    if (!keys.length)
      throw new TypeError('except() requires at least one key.');

    return {
      ...this.params.except(...keys),
      ...this.query.except(...keys),
      ...this.input.except(...keys),
    };
  }

  async execute(): Promise<Response> {
    return this.route.execute(this);
  }

  get(key: string, fallback: any = null): any {
    return this.input.get(key, this.query.get(key, this.params.get(key, fallback)));
  }

  has(key: string): boolean {
    return this.input.has(key) || this.query.has(key) || this.params.has(key);
  }

  only(...keys: string[]): Record<string, any> {
    if (!keys.length)
      throw new TypeError('only() requires at least one key.');

    return {
      ...this.params.only(...keys),
      ...this.query.only(...keys),
      ...this.input.only(...keys),
    };
  }
}
