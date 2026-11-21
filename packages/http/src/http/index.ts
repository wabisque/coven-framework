import type { Container } from "@hex-js/container";
import type Request from "#http/Request";

export { default as HttpException } from "#http/HttpException";
export { default as HttpKernel } from "#http/HttpKernel";
export { default as Request } from "#http/Request";
export { default as Response } from "#http/Response";

// What answers a request — the router (H3), or a function given to serve(): given the request and its
// container scope, it gives back a Response or a value that becomes one (see toResponse()).
export type RequestHandler = (request: Request, scope: Container) => unknown;

export interface HttpKernelOptions {
  // The most bytes a body may have; 1 MB unless said.
  maxBodyBytes?: number;
  // What's done with an error that isn't an HttpException, before its 500 is sent; it's written to the
  // console unless said. The exception handler takes this over in step 5 (H5).
  report?: (error: unknown) => void;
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

export interface HttpExceptionOptions {
  headers?: Readonly<Record<string, string>>;
}

export interface ResponseOptions {
  headers?: Readonly<Record<string, HeaderValue | undefined>>;
  status?: number;
}

export type HeaderValue = string | number | readonly string[];

// A query string's value: a key given more than once is an array.
export type QueryValue = string | string[];
