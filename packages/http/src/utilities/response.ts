import type { HeaderValue } from "#http";
import Response from "#http/Response";
import ResponseFactory from "#http/ResponseFactory";

const factory = new ResponseFactory();

// The helper `response()`, as Laravel's (H50): with a body, a response of it (`response("Created", 201, { "x-id": "4" })`); with none, the factory that makes the other kinds
// (`response().json(…)`, `response().download(…)`, `response().file(…)`, `response().redirect(…)`, `response().noContent()`).
export function response(): ResponseFactory;
export function response(body: string | Uint8Array | null, status?: number, headers?: Readonly<Record<string, HeaderValue | undefined>>): Response;
export function response(body?: string | Uint8Array | null, status = 200, headers: Readonly<Record<string, HeaderValue | undefined>> = {}): Response | ResponseFactory {
  return body === undefined ? factory : factory.make(body, status, headers);
}
