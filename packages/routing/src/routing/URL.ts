import { Config } from "@coven-js/config";
import type { Request } from "@coven-js/http";
import Router from "#routing/Router";
import { routeApplication } from "#internal/routing";
import { appKey, signPath, validSignature } from "#internal/signing";
import { withBase, withQuery } from "#internal/url";

// The URL facade (H22, H50), as Laravel's: the paths of named routes, and signed ones — a path whose `signature`, an
// HMAC of it with the app's key, proves the app made it, and, with `expires`, until when. The `signed`
// middleware checks one. `URL.temporarySignedRoute("verification.verify", 60, { id, hash })`.
//
// What gives a path gives it as a path, unless it's told to be absolute — the app's own address in front of it
// (`app.url`, from APP_URL), which is what a link in an email, a file or another service's page needs. The
// signature is of the path and its query and not of the host, so one that's signed is as good either way.
//
//   URL.route("invoices.show", { invoice: 12 })                   // "/invoices/12"
//   URL.route("invoices.show", { invoice: 12 }, true)             // "https://school.test/invoices/12"
//   URL.to("/exports/today.pdf", { format: "a4" })                // "https://school.test/exports/today.pdf?format=a4"
//   URL.frontend("/reset-password/abc", { email })                // the front end's (`app.frontendUrl`, FRONTEND_URL)
//   URL.signed("/downloads/9", {}, true)                          // any path, signed
//   URL.temporarySigned("/downloads/9", 30, { disk: "s3" }, true) // …until 30 minutes from now
export default class URL {
  // A path on this app, as an absolute URL: `app.url` in front of it, its query after it (values null or undefined are left out).
  static to(path: string, query: Readonly<Record<string, unknown>> = {}): string {
    return withBase(URL.setting("url"), withQuery(path, query));
  }

  // A path on the front end, as an absolute URL: `app.frontendUrl` (FRONTEND_URL) in front of it.
  static frontend(path: string, query: Readonly<Record<string, unknown>> = {}): string {
    return withBase(URL.setting("frontendUrl"), withQuery(path, query));
  }

  // A named route's path, its params filled in and the rest as its query; absolute with `app.url` in front when it's told to be.
  static route(name: string, params: Readonly<Record<string, string | number>> = {}, absolute = false): string {
    return URL.based(routeApplication().make(Router).url(name, params), absolute);
  }

  // A named route's path, signed, for good.
  static signedRoute(name: string, params: Readonly<Record<string, string | number>> = {}, absolute = false): string {
    return URL.based(signPath(appKey(routeApplication()), URL.route(name, params)), absolute);
  }

  // A named route's path, signed until a time, or for so many minutes.
  static temporarySignedRoute(name: string, expiration: Date | number, params: Readonly<Record<string, string | number>> = {}, absolute = false): string {
    if(Object.hasOwn(params, "signature") || Object.hasOwn(params, "expires"))
      throw new Error("A signed route's params can't be named signature or expires: they're the signature's.");

    return URL.signedRoute(name, { ...params, expires: URL.expiry(expiration) }, absolute);
  }

  // Any path of this app's (a query in it, or beside it, is signed too), signed, for good.
  static signed(path: string, query: Readonly<Record<string, unknown>> = {}, absolute = false): string {
    URL.unsigned(query);

    return URL.based(signPath(appKey(routeApplication()), withQuery(path, query)), absolute);
  }

  // Any path of this app's, signed until a time, or for so many minutes.
  static temporarySigned(path: string, expiration: Date | number, query: Readonly<Record<string, unknown>> = {}, absolute = false): string {
    URL.unsigned(query);

    return URL.based(signPath(appKey(routeApplication()), withQuery(path, { ...query, expires: URL.expiry(expiration) })), absolute);
  }

  // Whether a request's path and query carry a valid signature, not expired.
  static hasValidSignature(request: Request): boolean {
    return validSignature(appKey(routeApplication()), request.path, request.url.searchParams);
  }

  private static unsigned(query: Readonly<Record<string, unknown>>): void {
    if(Object.hasOwn(query, "signature") || Object.hasOwn(query, "expires"))
      throw new Error("A signed URL's query can't have signature or expires: they're the signature's.");
  }

  private static expiry(expiration: Date | number): number {
    return typeof expiration == "number"
      ? Math.floor(Date.now() / 1000) + Math.round(expiration * 60)
      : Math.floor(expiration.getTime() / 1000);
  }

  private static based(path: string, absolute: boolean): string {
    return absolute ? withBase(URL.setting("url"), path) : path;
  }

  private static setting(key: "url" | "frontendUrl"): string {
    const given = routeApplication().make(Config).get(`app.${key}`);

    if(typeof given != "string" || !given)
      throw new Error(`The app has no ${key == "url" ? "address" : "front end's address"} to put in front of a path: set app.${key} (${key == "url" ? "APP_URL" : "FRONTEND_URL"}).`);

    return given;
  }
}
