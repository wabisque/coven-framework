// Security headers and CORS (H42): the headers on every response (HSTS only over HTTPS, as a trusted proxy says), what a response set itself kept, the settings checked; and a page of another
// origin allowed or not — a preflight answered, `Vary: Origin`, never `*` with credentials, only the paths the configuration covers.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Response, serve } = await import("@coven-js/http");
const { Cors, Route, Router, RoutingServiceProvider, SecureHeaders } = await import("@coven-js/routing");

const throws = async run => run().then(() => null, error => error.message);
const start = async config => {
  const app = new Application({ providers: [RoutingServiceProvider], config });

  await app.boot();
  app.make(Router).globalMiddleware(Cors, SecureHeaders);
  Route.get("/api/things", () => ({ things: [] }));
  Route.get("/api/framed", () => new Response("x", { headers: { "x-frame-options": "SAMEORIGIN" } }));
  Route.post("/api/things", () => ({ made: true }));
  Route.get("/page", () => "page");

  const server = await serve(app, { port: 0, host: "127.0.0.1", trustedProxies: ["loopback"] });

  return { server, ask: (path, options = {}) => fetch(`http://127.0.0.1:${server.port}${path}`, options) };
};

// ---------- Security headers ----------
{
  const { server, ask } = await start({});
  const plain = await ask("/api/things");

  check("the defaults: nosniff, no framing, a referrer policy, an opener policy, a permissions policy; no HSTS over plain HTTP, no CSP", plain.headers.get("x-content-type-options") == "nosniff" && plain.headers.get("x-frame-options") == "DENY" && plain.headers.get("referrer-policy") == "strict-origin-when-cross-origin" && plain.headers.get("cross-origin-opener-policy") == "same-origin" && plain.headers.get("permissions-policy").includes("camera=()") && !plain.headers.has("strict-transport-security") && !plain.headers.has("content-security-policy"));
  const secure = await ask("/api/things", { headers: { "X-Forwarded-Proto": "https" } });
  check("over HTTPS, as a trusted proxy says, a year of HSTS with its subdomains", secure.headers.get("strict-transport-security") == "max-age=31536000; includeSubDomains");
  check("on a 404 and a 405 too: every response", (await ask("/nowhere")).headers.get("x-content-type-options") == "nosniff" && (await ask("/page", { method: "DELETE" })).headers.get("x-frame-options") == "DENY");
  check("a header the response set itself is left as it was", (await ask("/api/framed")).headers.get("x-frame-options") == "SAMEORIGIN");
  await server.close();
}

{
  const { server, ask } = await start({ security: { headers: { hsts: { maxAge: 63072000, preload: true }, frameOptions: "sameorigin", referrerPolicy: false, contentSecurityPolicy: { "default-src": ["'self'"], "frame-ancestors": ["'none'"] } } } });
  const answer = await ask("/page", { headers: { "X-Forwarded-Proto": "https" } });

  check("configured: HSTS with preload, SAMEORIGIN, a header left off with false, a Content-Security-Policy from directives", answer.headers.get("strict-transport-security") == "max-age=63072000; includeSubDomains; preload" && answer.headers.get("x-frame-options") == "SAMEORIGIN" && !answer.headers.has("referrer-policy") && answer.headers.get("content-security-policy") == "default-src 'self'; frame-ancestors 'none'");
  await server.close();
}

{
  const { server, ask } = await start({ security: { headers: { hsts: false, contentTypeOptions: false, contentSecurityPolicy: "default-src 'none'" } } });
  const answer = await ask("/page", { headers: { "X-Forwarded-Proto": "https" } });

  check("HSTS off, nosniff off, a policy given as text", !answer.headers.has("strict-transport-security") && !answer.headers.has("x-content-type-options") && answer.headers.get("content-security-policy") == "default-src 'none'");
  await server.close();
}

const { corsSettingsOf, headerSettingsOf } = await import("@coven-js/routing/internal/security");
const failure = run => { try { run(); return null; } catch(error) { return error.message; } };

check("header settings that are wrong are errors saying what's right: a frame option, an HSTS age, a preload with too short an age, a policy with a line break, a header that isn't text", failure(() => headerSettingsOf({ frameOptions: "ALLOW" })).includes('"DENY", "SAMEORIGIN"') && failure(() => headerSettingsOf({ hsts: { maxAge: -5 } })).includes("whole number of seconds") && failure(() => headerSettingsOf({ hsts: { maxAge: 100, preload: true } })).includes("preload needs") && failure(() => headerSettingsOf({ contentSecurityPolicy: "a\r\nSet-Cookie: x" })).includes("line break") && failure(() => headerSettingsOf({ referrerPolicy: 5 })).includes("must be text") && failure(() => headerSettingsOf("nope")).includes("must be an object"));
check("and are checked when the app boots, so a mistake stops it starting", await throws(() => start({ security: { headers: { frameOptions: "ALLOW" } } })) !== null && await throws(() => start({ cors: { allowedOrigins: ["*"], supportsCredentials: true } })) !== null);

// ---------- CORS ----------
{
  const { server, ask } = await start({ cors: { paths: ["api/*"], allowedOrigins: ["https://ledger.example/", "http://localhost:5173"], allowedOriginsPatterns: ["^https://[a-z0-9-]+\\.preview\\.example$"], allowedMethods: ["GET", "POST"], allowedHeaders: ["content-type", "x-xsrf-token"], exposedHeaders: ["x-request-id"], maxAge: 600, supportsCredentials: true } });
  const allowed = await ask("/api/things", { headers: { Origin: "https://ledger.example" } });

  check("an allowed origin gets its own origin back (never * with credentials), credentials, Vary: Origin and the headers it may read; the trailing slash in the setting doesn't matter", allowed.headers.get("access-control-allow-origin") == "https://ledger.example" && allowed.headers.get("access-control-allow-credentials") == "true" && allowed.headers.get("vary").includes("Origin") && allowed.headers.get("access-control-expose-headers") == "x-request-id");
  const pattern = await ask("/api/things", { headers: { Origin: "https://pr-12.preview.example" } });
  check("an origin matching a pattern is allowed too", pattern.headers.get("access-control-allow-origin") == "https://pr-12.preview.example");
  const stranger = await ask("/api/things", { headers: { Origin: "https://evil.example" } });
  check("another origin gets the answer with no CORS headers — the browser refuses it — and Vary: Origin so caches keep them apart", !stranger.headers.has("access-control-allow-origin") && stranger.headers.get("vary").includes("Origin") && stranger.status == 200);
  const preflight = await ask("/api/things", { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
  check("a preflight is answered 204 with what's allowed — the methods and headers the configuration lists, the age to keep it", preflight.status == 204 && preflight.headers.get("access-control-allow-origin") == "http://localhost:5173" && preflight.headers.get("access-control-allow-methods") == "GET, POST" && preflight.headers.get("access-control-allow-headers") == "content-type, x-xsrf-token" && preflight.headers.get("access-control-max-age") == "600");
  const refused = await ask("/api/things", { method: "OPTIONS", headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" } });
  check("a preflight from another origin is answered 204 without them", refused.status == 204 && !refused.headers.has("access-control-allow-origin"));
  const outside = await ask("/page", { headers: { Origin: "https://ledger.example" } });
  check("a path the configuration doesn't cover is left alone", !outside.headers.has("access-control-allow-origin") && !outside.headers.has("vary"));
  const same = await ask("/api/things");
  check("a request with no Origin (the same origin, a server, curl) is left alone", !same.headers.has("access-control-allow-origin"));
  await server.close();
}

{
  const { server, ask } = await start({ cors: { allowedOrigins: ["*"] } });
  const open = await ask("/api/things", { headers: { Origin: "https://anyone.example" } });
  const preflight = await ask("/api/things", { method: "OPTIONS", headers: { Origin: "https://anyone.example", "Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "x-custom" } });

  check('"*" allows every origin as *, and a preflight is answered with the method and headers it asked for', open.headers.get("access-control-allow-origin") == "*" && !open.headers.has("access-control-allow-credentials") && preflight.headers.get("access-control-allow-methods") == "PATCH" && preflight.headers.get("access-control-allow-headers") == "x-custom");
  await server.close();
}

{
  const { server, ask } = await start({});

  check("with no cors configuration nothing's added and an Origin is nothing to it", !(await ask("/api/things", { headers: { Origin: "https://x.example" } })).headers.has("access-control-allow-origin"));
  await server.close();
}

check("CORS settings that are wrong are errors, said: every origin with credentials, an origin that isn't one, a maxAge that isn't a number, a list that isn't a list; a string is a list", failure(() => corsSettingsOf({ allowedOrigins: ["*"], supportsCredentials: true })).includes("with credentials") && failure(() => corsSettingsOf({ allowedOrigins: ["ledger.example"] })).includes("isn't an origin") && failure(() => corsSettingsOf({ maxAge: "long" })).includes("maxAge") && failure(() => corsSettingsOf({ allowedMethods: 5 })).includes("list of text") && corsSettingsOf({ allowedOrigins: "https://a.test, https://b.test" }).origins.join() == "https://a.test,https://b.test" && corsSettingsOf(undefined) === null && corsSettingsOf(false) === null);
