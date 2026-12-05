import { URL } from "#routing";

// Helpers for the URL facade, as Laravel's `url()` and `route()` (H50).

// A path of this app's as an absolute URL (`url("/exports/today.pdf", { format: "a4" })`); with nothing, the URL facade itself
// (`url().signedRoute("unsubscribe", { id }, true)`).
export function url(): typeof URL;
export function url(path: string, query?: Readonly<Record<string, unknown>>): string;
export function url(path?: string, query: Readonly<Record<string, unknown>> = {}): string | typeof URL {
  return path === undefined ? URL : URL.to(path, query);
}

// A named route's URL, absolute as Laravel's is; a path with `false`.
export function route(name: string, params: Readonly<Record<string, string | number>> = {}, absolute = true): string {
  return URL.route(name, params, absolute);
}
