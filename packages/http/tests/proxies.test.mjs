// Behind a proxy and under load (H42): who a client is (the connection's address, or what a trusted proxy says — read from the right, so a client can't choose it), whether it came by HTTPS,
// which host it asked for; the configuration that says so, checked; and a server that stops by its own word — idle connections closed at once, what's answering given its time, then cut.
import { Agent, request as rawRequest } from "node:http";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { serve } = await import("@coven-js/http");

const throws = async run => run().then(() => null, error => error.message);
const who = request => ({ ip: request.ip(), ips: request.ips(), scheme: request.scheme(), secure: request.secure(), host: request.host(), origin: request.origin() });
const start = async (settings, options = {}) => {
  const app = new Application({ config: settings === undefined ? {} : { http: settings } });
  const server = await serve(app, { port: 0, host: "127.0.0.1", handler: request => who(request), ...options });

  return { server, ask: async headers => (await fetch(`http://127.0.0.1:${server.port}/`, { headers })).json() };
};

// ---------- Nobody trusted ----------
{
  const { server, ask } = await start();
  const answer = await ask({ "X-Forwarded-For": "203.0.113.5", "X-Forwarded-Proto": "https", "X-Forwarded-Host": "evil.test" });

  check("with no trusted proxy the connection's own address is the client's, and the forwarding headers are the client's say, ignored", answer.ip == "127.0.0.1" && answer.ips.join() == "127.0.0.1" && answer.scheme == "http" && !answer.secure && answer.host == `127.0.0.1:${server.port}` && answer.origin == `http://127.0.0.1:${server.port}`, JSON.stringify(answer));
  await server.close();
}

// ---------- A trusted proxy ----------
{
  const { server, ask } = await start({ trustedProxies: ["loopback"] });
  const lone = await ask({ "X-Forwarded-For": "203.0.113.5", "X-Forwarded-Proto": "https", "X-Forwarded-Host": "Ledger.Example" });

  check("from a trusted proxy: the client is the address in X-Forwarded-For, the scheme and host as it says", lone.ip == "203.0.113.5" && lone.ips.join() == "203.0.113.5,127.0.0.1" && lone.scheme == "https" && lone.secure && lone.host == "ledger.example" && lone.origin == "https://ledger.example", JSON.stringify(lone));
  const spoofed = await ask({ "X-Forwarded-For": "1.1.1.1, 198.51.100.7" });
  check("read from the right: what a client put to the left of the address the proxy saw is its own claim, and isn't the client's address", spoofed.ip == "198.51.100.7" && spoofed.ips.join() == "1.1.1.1,198.51.100.7,127.0.0.1", JSON.stringify(spoofed));
  const none = await ask({});
  check("a trusted proxy that sent no header: the connection's address, http", none.ip == "127.0.0.1" && none.scheme == "http");
  const many = await ask({ "X-Forwarded-Proto": "https, http", "X-Forwarded-Host": "a.test, b.test" });
  check("a list of schemes or hosts is read by its first", many.scheme == "https" && many.host == "a.test");
  const bad = await ask({ "X-Forwarded-Host": "evil.test/path?x=1<script>" });
  check("a host that isn't a host (a path, markup) is left out, not passed on", bad.host === undefined, JSON.stringify(bad));
  await server.close();
}

{
  const { server, ask } = await start({ trustedProxies: ["127.0.0.1", "10.0.0.0/8", "fd00::/8"] });
  const chain = await ask({ "X-Forwarded-For": "203.0.113.9, 10.1.2.3, 10.4.5.6" });

  check("proxies in a chain, by address and by subnet, are walked past to the first that isn't one", chain.ip == "203.0.113.9" && chain.ips.length == 4, JSON.stringify(chain));
  const allProxies = await ask({ "X-Forwarded-For": "10.1.1.1, 10.2.2.2" });
  check("a chain of proxies only: the first of them (there's no one else)", allProxies.ip == "10.1.1.1");
  await server.close();
}

{
  const { server, ask } = await start({ trustedProxies: ["10.0.0.0/8"] });
  const outsider = await ask({ "X-Forwarded-For": "203.0.113.5", "X-Forwarded-Proto": "https" });

  check("a connection from an address that isn't a trusted proxy's isn't believed, though other proxies are trusted", outsider.ip == "127.0.0.1" && outsider.scheme == "http");
  await server.close();
}

{
  const { server, ask } = await start({ trustedProxies: "*" });
  const everyone = await ask({ "X-Forwarded-For": "203.0.113.5" });

  check('"*" trusts every connection: for a server only its proxy can reach', everyone.ip == "203.0.113.5");
  await server.close();
}

{
  const { server, ask } = await start({ trustedProxies: "loopback, 10.0.0.0/8" });

  check("a comma-separated string, as an .env gives it, is a list; the setting in serve()'s options wins over the configuration", (await ask({ "X-Forwarded-For": "203.0.113.5" })).ip == "203.0.113.5");
  await server.close();

  const overriding = await start({ trustedProxies: ["loopback"] }, { trustedProxies: ["10.0.0.0/8"] });

  check("…", (await overriding.ask({ "X-Forwarded-For": "203.0.113.5" })).ip == "127.0.0.1");
  await overriding.server.close();
}

// ---------- The configuration ----------
check("a trusted proxy that isn't an address, a subnet or a name is an error saying what one is", (await throws(() => start({ trustedProxies: ["nope"] }))).includes("isn't a trusted proxy") && (await throws(() => start({ trustedProxies: ["10.0.0.0/40"] }))).includes("isn't a trusted proxy") && (await throws(() => start({ trustedProxies: [5] }))).includes("trustedProxies must be"));
check("so are a body limit, a timeout of another name, and a negative one", (await throws(() => start({ maxBodyBytes: -1 }))).includes("maxBodyBytes") && (await throws(() => start({ timeouts: { patience: 5 } }))).includes('has no "patience"') && (await throws(() => start({ timeouts: { shutdown: -1 } }))).includes("timeouts.shutdown") && (await throws(() => start("nope"))).includes("must be an object"));
{
  const { server } = await start({ maxBodyBytes: 10 }, { handler: async request => { await request.load(10); return "ok"; } });
  const big = await fetch(`http://127.0.0.1:${server.port}/`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "x".repeat(100) }) });

  check("the body limit in the configuration applies", big.status == 413);
  await server.close();
}

// ---------- Stopping ----------
{
  const { server } = await start({ timeouts: { shutdown: 300 } }, { handler: async request => request.path == "/slow" ? new Promise(resolve => setTimeout(() => resolve("late"), 5000)) : "quick" });
  const agent = new Agent({ keepAlive: true });
  const idle = await new Promise((resolve, reject) => { rawRequest({ host: "127.0.0.1", port: server.port, agent, path: "/" }, response => { response.resume(); response.on("end", () => resolve(true)); }).on("error", reject).end(); });
  const stuck = new Promise(resolve => rawRequest({ host: "127.0.0.1", port: server.port, path: "/slow", agent: false }, response => { response.resume(); response.on("end", () => resolve("answered")); }).on("error", () => resolve("cut")).end());

  await new Promise(resolve => setTimeout(resolve, 100));
  const started = Date.now();

  await server.close();
  const waited = Date.now() - started;
  check("close() lets a request being answered have its time (here 300 ms), then cuts it; an idle keep-alive connection is closed at once, not waited on", idle && (await stuck) == "cut" && waited >= 250 && waited < 2000, `${waited} ms`);
  agent.destroy();
}

{
  const { server } = await start({ timeouts: { shutdown: 3000 } }, { handler: async () => { await new Promise(resolve => setTimeout(resolve, 200)); return "finished"; } });
  const answer = fetch(`http://127.0.0.1:${server.port}/`).then(response => response.text());

  await new Promise(resolve => setTimeout(resolve, 50));
  await server.close();
  check("a request that finishes in its time is answered, and then the server stops", (await answer) == "finished");
  check("close() again is the same stop", (await server.close()) === undefined);
}
