import type Request from "#http/Request";
import type { Container } from "@hex-js/container";

export { default as HttpKernel } from "#http/HttpKernel";
export { default as Request } from "#http/Request";
export { default as Response } from "#http/Response";

export interface RequestHandler {
  (request: Request, scope: Container): unknown | Promise<unknown>;
}

export interface HttpKernelOptions {
  maxBodyBytes?: number;
}

export interface ServeOptions extends HttpKernelOptions {
  handler: RequestHandler;
  host?: string;
  port?: number;
}

export type { ResponseOptions } from "#http/Response";
export { serve } from "#utilities/http";
