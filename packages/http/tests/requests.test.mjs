// A request's id and its line in the log (H34): the id it came with or one made for it, on every response and in the error's record;
// one line when the response has gone — method, path, status, time, client — at the level its status calls for, a slow one raised,
// the query never in it, some paths left out; off unless the configuration says; the settings checked.
import { check } from "@coven-js/suite/check";
import { Application } from "@coven-js/foundation";
import { Response, serve } from "@coven-js/http";
import { LogManager, LogServiceProvider } from "@coven-js/log";

const { requestLogOf, isExcluded } = await import("@coven-js/http/internal/http");

const silence = console.error;
const routes = {
  "/ok": () => Response.json({ ok: true }),
  "/moved": () => Response.json({}, 302),
  "/missing": () => Response.json({ message: "no" }, 404),
  "/invalid": () => Response.json({ message: "no" }, 422),
  "/broken": () => {
    throw new TypeError("went wrong");
  },
  "/slow": async () => {
    await new Promise(resolve => setTimeout(resolve, 80));

    return Response.json({});
  },
};
const handler = request => (routes[request.path] ?? (() => Response.json({}, 404)))(request);
const withLog = async (requests, extra = {}) => {
  const app = new Application({ providers: [LogServiceProvider], config: { app: { env: "testing" }, logging: { default: "array", channels: { array: { driver: "array" } }, ...extra, ...requests === undefined ? {} : { requests } } } });
  const server = await serve(app, { port: 0, host: "127.0.0.1", handler });
  const get = (path, headers = {}) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers });

  return { app, server, get, records: () => app.make(LogManager).channel().records.filter(record => record.context.request !== undefined && /^[A-Z]+ \//.test(record.message)) };
};
// A line's written after the response is sent, so a moment's given for it.
const settle = () => new Promise(resolve => setTimeout(resolve, 30));

// ---------- The id ----------
{
  const { server, get } = await withLog();
  const made = await get("/ok");
  const given = await get("/ok", { "x-request-id": "req-2026.11_29-abc" });
  const bad = await get("/ok", { "x-request-id": "has spaces and \"quotes\"" });
  const long = await get("/ok", { "x-request-id": "a".repeat(65) });
  const missing = await get("/nowhere");
  console.error = () => {};
  const broken = await get("/broken");
  console.error = silence;
  await server.close();
  check("every response has the request's id: one made for it, 12 hex characters", /^[0-9a-f]{12}$/.test(made.headers.get("x-request-id") ?? ""), made.headers.get("x-request-id"));
  check("…the one it came with, if it's short and plain; one that isn't is replaced", given.headers.get("x-request-id") == "req-2026.11_29-abc" && /^[0-9a-f]{12}$/.test(bad.headers.get("x-request-id") ?? "") && /^[0-9a-f]{12}$/.test(long.headers.get("x-request-id") ?? ""));
  check("…an answer that's an error has it too, a 404 and a 500", /^[0-9a-f]{12}$/.test(missing.headers.get("x-request-id") ?? "") && /^[0-9a-f]{12}$/.test(broken.headers.get("x-request-id") ?? "") && broken.status == 500);
}

// ---------- The line ----------
{
  const { app, server, get, records } = await withLog({ enabled: true, except: ["/ok-quiet", "/assets/*"], slow: 50 });
  const ok = await get("/ok?token=secret&b=2");

  await get("/moved");
  await get("/missing");
  await get("/invalid");
  console.error = () => {};
  const broken = await get("/broken", { "x-request-id": "find-me" });
  console.error = silence;
  await get("/slow");
  await get("/ok-quiet");
  await get("/assets/app.js");
  await get("/assets");
  await settle();
  await server.close();

  const lines = records();
  const [first] = lines;
  check("a line for each request, once the response has gone: method, path, status, time in milliseconds", first?.message.match(/^GET \/ok 200 (\d+)ms$/) !== null && lines.length == 7, lines.map(line => line.message).join(" | "));
  check("…never the query, which may hold a token", !JSON.stringify(lines).includes("secret") && !JSON.stringify(lines).includes("token"));
  check("…with the request's id — the one in the response — and the client's address", first.context.request == ok.headers.get("x-request-id") && first.context.ip == "127.0.0.1" && first.channel == "testing", JSON.stringify(first.context));
  check("…at the level its status calls for: info for a success and a redirect, notice for a refusal, error for a failure", lines.map(line => line.level).join() == "info,info,notice,notice,error,warning,notice" && lines[0].message.includes("200") && lines[1].message.includes(" 302 ") && lines[2].message.includes(" 404 ") && lines[3].message.includes(" 422 ") && lines[4].message.includes(" 500 "), lines.map(line => `${line.level}:${line.message}`).join(" | "));
  check("…a slow one (the threshold passed) raised to a warning, saying so", lines[5].message.startsWith("GET /slow 200") && lines[5].level == "warning" && lines[5].context.slow === true && Number(lines[5].message.match(/(\d+)ms$/)[1]) >= 50);
  check("…the paths left out aren't there — one exactly, and a prefix — but /assets itself, which the prefix /assets/* isn't, is", !lines.some(line => line.message.includes("/ok-quiet") || line.message.includes("/assets/app.js")) && lines.at(-1).message.startsWith("GET /assets 404"));
  const errorRecord = app.make(LogManager).channel().records.find(record => record.message == "went wrong");
  check("the error's own record has the same id, to be found with its line", errorRecord?.context.request == "find-me" && lines[4].context.request == "find-me" && broken.headers.get("x-request-id") == "find-me", JSON.stringify(errorRecord?.context));
}

// ---------- Off, and nowhere to write ----------
{
  const off = await withLog(undefined);
  await off.get("/ok");
  await settle();
  await off.server.close();
  check("with no logging.requests, no line is written", off.records().length == 0);

  const disabled = await withLog({ enabled: false });
  await disabled.get("/ok");
  await settle();
  await disabled.server.close();
  check("…nor with it disabled", disabled.records().length == 0);

  const bare = new Application({ config: { logging: { requests: { enabled: true } } } });
  const server = await serve(bare, { port: 0, host: "127.0.0.1", handler });
  const answer = await fetch(`http://127.0.0.1:${server.port}/ok`);
  await settle();
  await server.close();
  check("with logging on and no LogServiceProvider there's nowhere to write: the request is answered, nothing breaks", answer.status == 200 && /^[0-9a-f]{12}$/.test(answer.headers.get("x-request-id") ?? ""));

  const wrong = new Application({ config: { logging: { requests: { enabled: "yes" } } } });
  const written = [];
  const stderr = process.stderr.write;
  process.stderr.write = text => { written.push(String(text)); return true; };
  const badServer = await serve(wrong, { port: 0, host: "127.0.0.1", handler });
  const bad = await fetch(`http://127.0.0.1:${badServer.port}/ok`);
  await settle();
  process.stderr.write = stderr;
  await badServer.close();
  check("a setting that's wrong is said on the console, and never changes the response", bad.status == 200 && written.join().includes("The request wasn't logged: The logging configuration's requests.enabled must be true or false."), written.join());
}

// ---------- The settings ----------
const refusal = value => {
  try {
    requestLogOf(value);

    return null;
  } catch(error) {
    return error.message;
  }
};

check("the settings: off with none; slow as text, as an environment gives it; 0 or empty for none", JSON.stringify(requestLogOf(undefined)) == '{"enabled":false,"except":[],"slow":null}' && JSON.stringify(requestLogOf({ enabled: true, slow: "800" })) == '{"enabled":true,"except":[],"slow":800}' && requestLogOf({ enabled: true, slow: 0 }).slow === null && requestLogOf({ enabled: true, slow: "" }).slow === null);
check("…what they can't be: said", refusal({ enabled: 1 }) == "The logging configuration's requests.enabled must be true or false." && refusal({ except: "/x" }) == "The logging configuration's requests.except must be a list of paths, each exact or ending in * for a prefix." && refusal({ slow: -5 }) == "The logging configuration's requests.slow must be the milliseconds a request takes to count as slow, or null for none." && refusal("on") == "The logging configuration's requests must be an object: { enabled, except, slow }.");
check("a path is excluded when it's exact, or starts with a prefix that ends in *", isExcluded("/api/csrf-cookie", ["/api/csrf-cookie"]) && !isExcluded("/api/csrf-cookie/more", ["/api/csrf-cookie"]) && isExcluded("/assets/app.js", ["/assets/*"]) && !isExcluded("/assetsx", ["/assets/*"]) && !isExcluded("/ok", []));
