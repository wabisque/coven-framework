import type Request from "#http/Request";
import { currentRequest } from "#internal/http";

// The helper `request()`, as Laravel's (H50): the request being answered, found wherever it's awaited in a route, a controller or middleware; given a key, its input — `request("email")`,
// `request("page", 1)` — as `request().input()` gives it. Outside a request, an error.
export function request(): Request;
export function request(key: string, fallback?: unknown): unknown;
export function request(key?: string, fallback?: unknown): Request | unknown {
  const current = currentRequest();

  if(!current)
    throw new Error("request() answers for the request being answered, and there's none here: use it in a route, a controller or middleware.");

  return key === undefined ? current.request : current.request.input(key, fallback);
}
