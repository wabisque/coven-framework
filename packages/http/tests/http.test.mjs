// HTTP requests and responses (H2): a request-scoped handler served over node:http.
import { check } from "@coven-js/suite/check";
import { Application } from "@coven-js/foundation";
import { request as rawRequest } from "node:http";
import { ErrorHandler, HttpError, Request, Response, serve } from "@coven-js/http";
import { currentRequest, setRouteParameters } from "@coven-js/http/internal/http";

class RequestToken {}

const invalidApp = new Application();
const invalidOptions = await serve(invalidApp, {
  port: 0,
  host: "127.0.0.1",
  maxBodyBytes: -1,
  handler: () => null
}).then(() => null, error => error);
check("invalid server options fail before the application boots", invalidOptions instanceof RangeError && !invalidApp.booted);

const app = new Application();
const reported = [];
app.instance(ErrorHandler, new ErrorHandler({ log: error => reported.push(error) }));
let sequence = 0;
app.scoped(RequestToken, () => ({ id: ++sequence }));

const server = await serve(app, {
  port: 0,
  host: "127.0.0.1",
  maxBodyBytes: 256,
  handler: async (request, scope) => {
    if(request.path == "/input") {
      setRouteParameters(request, { invoice: "inv-42" });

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

    if(request.path == "/array")
      return { first: request.input("0.amount"), all: request.all() };
    if(request.path == "/mutate") {
      const nested = request.input("nested");
      let refused = false;

      try {
        Reflect.set(nested, "changed", true);
        refused = !Reflect.get(nested, "changed");
      } catch {
        refused = true;
      }

      return { refused, changed: request.input("nested.changed") ?? null };
    }
    if(request.path == "/missing")
      throw new HttpError(404);
    if(request.path == "/teapot")
      throw new HttpError(418, "Short and stout", { headers: { "x-kind": "teapot" } });
    if(request.path == "/bytes")
      return new Uint8Array([1, 2, 3]);
    if(request.path == "/bad-header")
      return Response.redirect("/x\r\nSet-Cookie: a=b");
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
    if(request.path == "/current") {
      const before = currentRequest()?.request === request;
      await new Promise(resolve => setTimeout(resolve, 20));
      return { before, after: currentRequest()?.request === request, scoped: currentRequest()?.scope.make(Request) === request, user: await request.user() };
    }
    if(request.path == "/cookies")
      return Response.json({ sent: request.cookies(), theme: request.cookie("theme") ?? null })
        .header("set-cookie", "legacy=1; Path=/")
        .cookie("theme", "dark mode", { minutes: 60 })
        .cookie("cart", "1", { path: "/shop", domain: "ledger.test", secure: true, httpOnly: false, sameSite: "strict" })
        .cookie("cart", "2", { path: "/shop", domain: "ledger.test", secure: true, httpOnly: false, sameSite: "strict" })
        .withoutCookie("old");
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
check("fallbacks, typed getters, has(), and only()", input.fallback == "fallback" && input.string == "42" && input.integer == 42 && input.boolean && input.has && input.only.override == "body");
check("…only() gives input nested as it was, as Laravel's", JSON.stringify(input.only) == '{"override":"body","lines":[{"amount":"12.30"}]}', JSON.stringify(input.only));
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

const array = await fetch(`${base}/array?page=2`, { method: "POST", headers: { "content-type": "application/json" }, body: '[{"amount":5},{"amount":7}]' }).then(response => response.json());
check("a JSON array body is its items by index, over the query, as Laravel's", array.first == 5 && array.all["1"].amount == 7 && array.all.page == "2", JSON.stringify(array));

const scalar = await fetch(`${base}/array`, { method: "POST", headers: { "content-type": "application/json" }, body: '"text"' });
check("…a JSON body that's neither an object nor an array is a 400", scalar.status == 400);

// Nesting, on a server with the default limit: 256 levels are read, more aren't.
const roomy = await serve(new Application(), { port: 0, host: "127.0.0.1", handler: () => null });
const nested = depth => fetch(`http://127.0.0.1:${roomy.port}/`, { method: "POST", headers: { "content-type": "application/json" }, body: "[".repeat(depth) + "]".repeat(depth) });
const [allowed, deep] = await Promise.all([nested(256), nested(100_000)]);
await roomy.close();
check("…and one nested too deeply, a 400 rather than an overflowing stack", allowed.status == 204 && deep.status == 400, `${allowed.status} ${deep.status}`);

const mutated = await fetch(`${base}/mutate`, { method: "POST", headers: { "content-type": "application/json" }, body: '{"nested":{"a":1}}' }).then(response => response.json());
check("input is frozen: a handler can't change it", mutated.refused && mutated.changed === null, JSON.stringify(mutated));

// A body whose Content-Length is over the limit, of which only a few bytes are ever sent: refused at once.
const early = await new Promise(resolve => {
  const raw = rawRequest({ host: "127.0.0.1", port: server.port, path: "/input", method: "POST", headers: { "content-type": "application/json", "content-length": "100000000" } }, response => {
    response.resume();
    resolve({ status: response.statusCode, connection: response.headers.connection });
    raw.destroy();
  });

  raw.on("error", () => {});
  raw.write('{"a":1');
  setTimeout(() => {
    resolve(null);
    raw.destroy();
  }, 2000);
});
check("a declared Content-Length over the limit: 413 before the body is read, and the connection closed", early?.status == 413 && early.connection == "close", JSON.stringify(early));

const missing = await fetch(`${base}/missing`);
const teapot = await fetch(`${base}/teapot`);
check("an HttpError is its status, its message (the status's own unless given) and its headers", missing.status == 404 && (await missing.json()).message == "Not Found" && teapot.status == 418 && (await teapot.json()).message == "Short and stout" && teapot.headers.get("x-kind") == "teapot");

const bytes = await fetch(`${base}/bytes`);
check("bytes a handler gives back are sent as themselves", bytes.headers.get("content-type") == "application/octet-stream" && [...new Uint8Array(await bytes.arrayBuffer())].join() == "1,2,3");

const reportedBefore = reported.length;
const badHeader = await fetch(`${base}/bad-header`, { redirect: "manual" });
check("a response node:http won't send (a header with a line break): a 500, reported", badHeader.status == 500 && reported.length == reportedBefore + 1 && !badHeader.headers.has("set-cookie"));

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

const cookies = await fetch(`${base}/cookies`, { headers: { cookie: "theme=light%20mode; a=1; theme=second; __proto__=x" } });
const sent = await cookies.json();
const setCookies = cookies.headers.getSetCookie();
check("request.cookies(): each decoded, the first of a name winning, no __proto__", sent.theme == "light mode" && JSON.stringify(sent.sent) == '{"theme":"light mode","a":"1"}', JSON.stringify(sent));
check("response.cookie(): one Set-Cookie each, after one set as a header; set again, replaced", setCookies.length == 4 && setCookies[0] == "legacy=1; Path=/" && setCookies.filter(cookie => cookie.startsWith("cart=")).length == 1, setCookies.join(" | "));
check("…the value encoded; minutes as Max-Age and Expires; HttpOnly and SameSite=Lax unless said", /^theme=dark%20mode; Path=\/; Max-Age=3600; Expires=[^;]+ GMT; HttpOnly; SameSite=Lax$/.test(setCookies[1] ?? ""), setCookies[1]);
check("…a path, domain, Secure and SameSite=Strict as said", setCookies[2] == "cart=2; Path=/shop; Domain=ledger.test; Secure; SameSite=Strict", setCookies[2]);
check("…withoutCookie(): empty, kept for no time", /^old=; Path=\/; Max-Age=0; Expires=[^;]+; HttpOnly; SameSite=Lax$/.test(setCookies[3] ?? ""), setCookies[3]);
const cookieRefusal = run => {
  try {
    run();
    return null;
  } catch(error) {
    return error.message;
  }
};
check("…a name that can't be a cookie's, or SameSite=None without Secure: refused", cookieRefusal(() => new Response().cookie("a b", "1")) == `"a b" can't be a cookie's name.` && cookieRefusal(() => new Response().cookie("x", "1", { sameSite: "none" })) == "The cookie x is SameSite=None, which browsers only keep when it's secure too." && new Response().cookie("x", "1").cookie("x") == "1");

const currents = await Promise.all([fetch(`${base}/current`), fetch(`${base}/current?other=1`)].map(answer => answer.then(response => response.json())));
check("the current request: the one being answered, through what it awaits, two at once apart, with its scope", currents.every(current => current.before && current.after && current.scoped) && currentRequest() === undefined, JSON.stringify(currents));
check("…request.user() with no authentication: null", currents.every(current => current.user === null));

const failed = await fetch(`${base}/throw`);
const failure = await failed.json();
check("handler errors become a generic JSON 500", failed.status == 500 && failure.message == "Internal Server Error" && !JSON.stringify(failure).includes("Do not expose"));
check("…and are reported, which an HttpError isn't", reported.at(-1)?.message == "Do not expose this detail." && reported.every(error => !(error instanceof HttpError)), reported.map(String).join(" | "));

const scoped = await Promise.all([
  fetch(`${base}/scope`).then(response => response.json()),
  fetch(`${base}/scope`).then(response => response.json())
]);
check("one request shares a scoped value and concurrent requests get different values", scoped.every(value => value.same) && scoped[0].id != scoped[1].id);

await server.close();
await app.terminate();
const closed = await fetch(`${base}/json`).then(() => false, () => true);
check("close() and application termination stop the server", closed);
