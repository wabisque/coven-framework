import { config } from "@coven-js/config";
import type { Request, Response } from "@coven-js/http";
import type { Next } from "#routing";
import { headerSettingsOf } from "#internal/security";

// Security headers on every response (H42), as the ones Laravel apps add with a package: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`,
// `Cross-Origin-Opener-Policy`, `Permissions-Policy`, a Content-Security-Policy if the configuration gives one, and `Strict-Transport-Security` — only on a request that came by HTTPS
// (`request.secure()`, which a trusted proxy's `X-Forwarded-Proto` makes true), since HSTS over HTTP means nothing and a browser told by the wrong one would be locked out. One the
// response has already set is left as it was. Global middleware: `router.globalMiddleware(SecureHeaders)`; `config("security.headers")` changes it.
export default class SecureHeaders {
  async handle(request: Request, next: Next): Promise<Response> {
    const settings = headerSettingsOf(config("security.headers"));
    const response = await next(request);
    const set = (name: string, value: string | false) => {
      if(value !== false && response.header(name) === undefined)
        response.header(name, value);
    };

    set("X-Content-Type-Options", settings.contentTypeOptions && "nosniff");
    set("X-Frame-Options", settings.frameOptions);
    set("Referrer-Policy", settings.referrerPolicy);
    set("Permissions-Policy", settings.permissionsPolicy);
    set("Cross-Origin-Opener-Policy", settings.crossOriginOpenerPolicy);
    set("Content-Security-Policy", settings.contentSecurityPolicy);

    if(settings.hsts && request.secure())
      set("Strict-Transport-Security", `max-age=${settings.hsts.maxAge}${settings.hsts.includeSubDomains ? "; includeSubDomains" : ""}${settings.hsts.preload ? "; preload" : ""}`);

    return response;
  }
}
