// HTTP requests and responses (H2): a request-scoped handler served over node:http.
import { check } from "@hex-js/testing/check";
import { Application } from "@hex-js/foundation";
import { Request, Response, serve } from "@hex-js/http";

class RequestToken {}

const invalidApp = new Application();
const invalidOptions = await serve(invalidApp, {
  port: 0,
  maxBodyBytes: -1,
  handler: () => null
}).then(() => null, error => error);
check("invalid server options fail before the application boots", invalidOptions instanceof RangeError && !invalidApp.booted);

const app = new Application();
let sequence = 0;
app.scoped(RequestToken, () => ({ id: ++sequence }));

const server = await serve(app, {
  port: 0,
  maxBodyBytes: 256,
  handler: async (request, scope) => {
    if(request.path == "/input") {
      request.setRouteParameters({ invoice: "inv-42" });

      return {
        amount: request.input("lines.0.amount"),
        override: request.input("override"),
        repeated: request.query("tag"),
        fallback: request.input("missing", "fallback"),
        string: request.string("age"),
        integer: request.integer("age"),
        boolean: request.boolean("enabled"),
        has: request.has("lines.0.amount"),
        requestInScope: scope.make(Request) === request,
        route: request.route("invoice"),
        only: request.only("override", "lines.0.amount"),
        cookie: request.cookie("session"),
        header: request.header("X-Example"),
        expectsJson: request.expectsJson(),
        path: request.path,
        url: request.url.pathname,
        ip: request.ip()
      };
    }

    if(request.path == "/form")
      return request.all();
    if(request.path == "/empty-json")
      return request.all();
    if(request.path == "/unsupported")
      return request.all();
    if(request.path == "/unsafe")
      return request.all();
    if(request.path == "/scope") {
      const first = scope.make(RequestToken);
      await new Promise(resolve => setImmediate(resolve));
      const second = scope.make(RequestToken);

      return { same: first === second, id: first.id };
    }
    if(request.path == "/throw")
      throw new Error("Do not expose this detail.");
    if(request.path == "/custom-response")
      return new Response("created", { status: 201, headers: { "content-type": "text/plain" } })
        .header("x-chain", "yes");
    if(request.path == "/redirect")
      return Response.redirect("/target");
    if(request.path == "/head")
      return "head response";
    if(request.path == "/null")
      return null;
    if(request.path == "/undefined")
      return undefined;
    if(request.path == "/number")
      return 42;
    if(request.path == "/json")
      return { ok: true };

    return new Response("accepted").status(202);
  }
});

const base = `http://127.0.0.1:${server.port}`;
const inputResponse = await fetch(`${base}/input?tag=a&tag=b&override=query`, {
  method: "POST",
  headers: {
    "content-type": "application/json; charset=utf-8",
    "accept": "application/json",
    "x-example": "case-insensitive",
    "cookie": "session=hello%20world; other=value"
  },
  body: JSON.stringify({
    lines: [{ amount: "12.30" }],
    override: "body",
    age: "42",
    enabled: "yes"
  })
});
const input = await inputResponse.json();
check("body input wins over query input, and nested dot keys work", input.amount == "12.30" && input.override == "body");
check("repeated query values become an array", input.repeated?.join() == "a,b");
check("fallbacks, typed getters, has(), and only()", input.fallback == "fallback" && input.string == "42" && input.integer == 42 && input.boolean && input.has && input.only.override == "body" && input.only["lines.0.amount"] == "12.30");
check("the current Request is bound in its request scope", input.requestInScope);
check("route parameters can be read after the router sets them", input.route == "inv-42");
check("headers are case-insensitive, cookies decode, and JSON is expected", input.header == "case-insensitive" && input.cookie == "hello world" && input.expectsJson);
check("request path, URL, and remote IP are available", input.path == "/input" && input.url == "/input" && typeof input.ip == "string");
check("the app boots before serving", app.booted);

const formResponse = await fetch(`${base}/form`, {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: "tag=one&tag=two&name=Ledger"
});
const form = await formResponse.json();
check("form bodies parse and preserve repeated values", form.tag?.join() == "one,two" && form.name == "Ledger");

const emptyJson = await fetch(`${base}/empty-json`, {
  method: "POST",
  headers: { "content-type": "application/json" }
});
check("an empty JSON body becomes an empty object", Object.keys(await emptyJson.json()).length == 0);

const unsupported = await fetch(`${base}/unsupported`, {
  method: "POST",
  headers: { "content-type": "text/plain" },
  body: "not parsed as request input"
});
check("unsupported non-empty body types return 415 instead of being ignored", unsupported.status == 415);

const unsafeResponse = await fetch(`${base}/unsafe`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: '{"__proto__":{"polluted":true},"nested":{"__proto__":{"polluted":true}},"safe":1}'
});
const unsafe = await unsafeResponse.json();
check("prototype keys are discarded from request input", unsafe.safe == 1 && !Object.hasOwn(unsafe, "__proto__") && !Object.hasOwn(unsafe.nested, "__proto__") && ({}).polluted === undefined);

const malformed = await fetch(`${base}/input`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{"
});
check("invalid JSON returns a 400 without exposing parser details", malformed.status == 400 && (await malformed.json()).message == "Bad Request");

const oversized = await fetch(`${base}/input`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ value: "x".repeat(300) })
});
check("a body above the configured limit returns 413", oversized.status == 413 && (await oversized.json()).message == "Payload Too Large");

const custom = await fetch(`${base}/custom-response`);
check("Response instances preserve status, headers, and body", custom.status == 201 && custom.headers.get("content-type") == "text/plain; charset=utf-8" && custom.headers.get("x-chain") == "yes" && await custom.text() == "created");

const redirect = await fetch(`${base}/redirect`, { redirect: "manual" });
check("redirect responses set Location and the redirect status", redirect.status == 302 && redirect.headers.get("location") == "/target");

const head = await fetch(`${base}/head`, { method: "HEAD" });
check("HEAD keeps the GET content length but sends no body", head.status == 200 && head.headers.get("content-length") == String(Buffer.byteLength("head response")) && await head.text() == "");

const noContent = await Promise.all([
  fetch(`${base}/null`),
  fetch(`${base}/undefined`)
]);
check("null and undefined handlers return 204 without a body", noContent.every(response => response.status == 204));

const json = await fetch(`${base}/json`);
const number = await fetch(`${base}/number`);
check("objects and primitive values are returned as JSON", json.headers.get("content-type") == "application/json; charset=utf-8" && await json.json().then(value => value.ok) && await number.json() == 42);

const accepted = await fetch(`${base}/accepted`);
check("status() can be chained on a Response", accepted.status == 202 && await accepted.text() == "accepted");

const failed = await fetch(`${base}/throw`);
const failure = await failed.json();
check("handler errors become a generic JSON 500", failed.status == 500 && failure.message == "Internal Server Error" && !JSON.stringify(failure).includes("Do not expose"));

const scoped = await Promise.all([
  fetch(`${base}/scope`).then(response => response.json()),
  fetch(`${base}/scope`).then(response => response.json())
]);
check("one request shares a scoped value and concurrent requests get different values", scoped.every(value => value.same) && scoped[0].id != scoped[1].id);

await server.close();
await app.terminate();
const closed = await fetch(`${base}/json`).then(() => false, () => true);
check("close() and application termination stop the server", closed);
