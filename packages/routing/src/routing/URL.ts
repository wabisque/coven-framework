import type { Request } from "@coven-js/http";
import Router from "#routing/Router";
import { routeApplication } from "#internal/routing";
import { appKey, signPath, validSignature } from "#internal/signing";

// The URL facade (H22), as Laravel's: the paths of named routes, and signed ones — a path whose `signature`, an
// HMAC of it with the app's key, proves the app made it, and, with `expires`, until when. The `signed`
// middleware checks one. `URL.temporarySignedRoute("verification.verify", 60, { id, hash })`.
export default class URL {
  // A named route's path, its params filled in and the rest as its query.
  static route(name: string, params: Readonly<Record<string, string | number>> = {}): string {
    return routeApplication().make(Router).url(name, params);
  }

  // A named route's path, signed, for good.
  static signedRoute(name: string, params: Readonly<Record<string, string | number>> = {}): string {
    return signPath(appKey(routeApplication()), URL.route(name, params));
  }

  // A named route's path, signed until a time, or for so many minutes.
  static temporarySignedRoute(name: string, expiration: Date | number, params: Readonly<Record<string, string | number>> = {}): string {
    const expires = typeof expiration == "number"
      ? Math.floor(Date.now() / 1000) + Math.round(expiration * 60)
      : Math.floor(expiration.getTime() / 1000);

    if(Object.hasOwn(params, "signature") || Object.hasOwn(params, "expires"))
      throw new Error("A signed route's params can't be named signature or expires: they're the signature's.");

    return URL.signedRoute(name, { ...params, expires });
  }

  // Whether a request's path and query carry a valid signature, not expired.
  static hasValidSignature(request: Request): boolean {
    return validSignature(appKey(routeApplication()), request.path, request.url.searchParams);
  }
}
