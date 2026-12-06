import { config } from "@coven-js/config";
import { Response } from "@coven-js/http";
import type { Request } from "@coven-js/http";
import type { Next } from "#routing";
import { corsAllows, corsCovers, corsSettingsOf } from "#internal/security";

// Cross-origin requests (H42), as Laravel's HandleCors: a page of another origin may call the API from a browser only if `config("cors")` allows its origin. A preflight (an `OPTIONS`
// with `Access-Control-Request-Method`) is answered here, 204, with what's allowed; a request from an allowed origin has `Access-Control-Allow-Origin` (its own origin, never `*`
// with credentials) and `Vary: Origin`; one from another origin gets no CORS headers, and the browser refuses to show it. With no `allowedOrigins` it does nothing: Ledger and
// its API share an origin. Global middleware: `router.globalMiddleware(Cors)`.
export default class Cors {
  async handle(request: Request, next: Next): Promise<Response> {
    const settings = corsSettingsOf(config("cors"));
    const origin = request.header("origin");

    if(!settings || typeof origin != "string" || !corsCovers(settings, request.path))
      return next(request);

    const allowed = corsAllows(settings, origin);
    const preflight = request.method.toUpperCase() == "OPTIONS" && request.header("access-control-request-method") !== undefined;
    const response = preflight ? new Response(null, { status: 204 }) : await next(request);

    response.header("Vary", [response.header("Vary"), "Origin"].filter(Boolean).join(", "));

    if(!allowed)
      return response;

    response.header("Access-Control-Allow-Origin", settings.origins.includes("*") && !settings.credentials ? "*" : origin);

    if(settings.credentials)
      response.header("Access-Control-Allow-Credentials", "true");

    if(preflight) {
      const wantedMethod = String(request.header("access-control-request-method")).toUpperCase();
      const wantedHeaders = request.header("access-control-request-headers");

      response.header("Access-Control-Allow-Methods", settings.methods.includes("*") ? wantedMethod : settings.methods.join(", "));

      if(typeof wantedHeaders == "string" || settings.headers.length)
        response.header("Access-Control-Allow-Headers", settings.headers.includes("*") ? String(wantedHeaders ?? "") : settings.headers.join(", "));

      if(settings.maxAge)
        response.header("Access-Control-Max-Age", String(settings.maxAge));
    } else if(settings.exposed.length)
      response.header("Access-Control-Expose-Headers", settings.exposed.join(", "));

    return response;
  }
}
