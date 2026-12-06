// Signed URLs (H22): a named route's path signed with the app's key — for good, or until a time — its path and
// query signed and not its host; the `signed` middleware letting through only what the app signed, unchanged and
// unexpired, whatever order its query is in; what's refused without a key, or with too short a one.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Route, RoutingServiceProvider, URL, url: urlOf, route } = await import("@coven-js/routing");
const { createTestClient } = await import("@coven-js/testing");

const key = `base64:${Buffer.alloc(32, 7).toString("base64")}`;
const app = new Application({ providers: [RoutingServiceProvider], config: { app: { key, url: "https://school.test/", frontendUrl: "https://app.school.test" } } });

Route.get("/verify-email/{id}/{hash}", (request, { id, hash }) => ({ id, hash, valid: URL.hasValidSignature(request) })).name("verification.verify").middleware("signed");
Route.get("/unsubscribe/{id}", (request, { id }) => ({ id })).name("unsubscribe").middleware("signed");

const client = await createTestClient(app);

try {
  const signed = URL.temporarySignedRoute("verification.verify", 60, { id: 4, hash: "ab12" });
  const url = new globalThis.URL(signed, "http://ledger.test");
  check("temporarySignedRoute(): the route's path, `expires` an hour on, and a SHA-256 `signature`", url.pathname == "/verify-email/4/ab12" && Math.abs(Number(url.searchParams.get("expires")) - (Date.now() / 1000 + 3600)) < 5 && /^[0-9a-f]{64}$/.test(url.searchParams.get("signature") ?? ""), signed);

  const answered = await client.getJson(signed);
  check("signed: the path it signed let through, and hasValidSignature() says so", answered.status == 200 && answered.json("id") == "4" && answered.json("valid") === true, answered.body);

  const reordered = `${url.pathname}?signature=${url.searchParams.get("signature")}&expires=${url.searchParams.get("expires")}`;
  check("…its query in another order: still the app's", (await client.getJson(reordered)).status == 200);

  const tampered = [
    signed.replace("/4/", "/5/"),
    signed.replace(/expires=\d+/, `expires=${Math.floor(Date.now() / 1000) + 99999}`),
    `${signed}&admin=1`,
    signed.replace(/signature=[0-9a-f]+/, "signature=00"),
    url.pathname,
  ];
  const statuses = await Promise.all(tampered.map(async path => (await client.getJson(path)).status));
  const refusal = await client.getJson(tampered[0]);
  check("…its id, its expiry or its query changed, its signature changed or missing: 403, Invalid signature.", statuses.every(status => status == 403) && refusal.json("message") == "Invalid signature.", statuses.join());

  const now = Date.now;
  Date.now = () => now() + 61 * 60_000;
  const expired = (await client.getJson(signed)).status;
  Date.now = now;
  check("…one past its expiry: 403", expired == 403);

  const forever = URL.signedRoute("unsubscribe", { id: 9 });
  check("signedRoute(): signed for good, no `expires`", !forever.includes("expires=") && (await client.getJson(forever)).status == 200, forever);

  const until = URL.temporarySignedRoute("unsubscribe", new Date(Date.now() + 120_000), { id: 9 });
  check("…until a Date", Number(new globalThis.URL(until, "http://x").searchParams.get("expires")) == Math.floor((Date.now() + 120_000) / 1000) && URL.route("unsubscribe", { id: 9 }) == "/unsubscribe/9");

  // H50: absolute URLs, any path signed, the helpers.
  check("to(): the app's address in front of a path, a query after it (nulls left out, an array repeated), the address's slash not doubled", URL.to("/exports/today.pdf", { format: "a4", skip: null, ids: [1, 2] }) == "https://school.test/exports/today.pdf?format=a4&ids=1&ids=2");
  check("frontend(): the front end's address", URL.frontend("/reset-password/abc", { email: "a@b.test" }) == "https://app.school.test/reset-password/abc?email=a%40b.test");
  check("route(): a path, or absolute when told to be", URL.route("unsubscribe", { id: 9 }) == "/unsubscribe/9" && URL.route("unsubscribe", { id: 9 }, true) == "https://school.test/unsubscribe/9");
  const absolute = URL.signedRoute("unsubscribe", { id: 3 }, true);
  check("signedRoute(…, true): absolute, and as good as the path — the host isn't signed", absolute.startsWith("https://school.test/unsubscribe/3?signature=") && (await client.getJson(absolute.replace("https://school.test", ""))).status == 200);
  const anyPath = URL.signed("/unsubscribe/5", { from: "mail" });
  check("signed(): any path, its query signed with it — changed, it's refused", (await client.getJson(anyPath)).status == 200 && (await client.getJson(anyPath.replace("from=mail", "from=web"))).status == 403);
  const anyUntil = URL.temporarySigned("/unsubscribe/5", 30, {}, true);
  check("temporarySigned(): until so many minutes, absolute", Number(new globalThis.URL(anyUntil).searchParams.get("expires")) > Date.now() / 1000 && (await client.getJson(anyUntil.replace("https://school.test", ""))).status == 200);
  check("helpers: url(path) is to(), url() the facade, route() absolute unless false", urlOf("/a", { b: 1 }) == "https://school.test/a?b=1" && urlOf() === URL && route("unsubscribe", { id: 2 }) == "https://school.test/unsubscribe/2" && route("unsubscribe", { id: 2 }, false) == "/unsubscribe/2");

  const message = run => {
    try {
      run();
      return null;
    } catch(error) {
      return error.message;
    }
  };
  check("params named signature or expires: refused", message(() => URL.temporarySignedRoute("unsubscribe", 5, { id: 1, expires: 1 })) == "A signed route's params can't be named signature or expires: they're the signature's.");

  check("signed() refuses a query with the signature's names", message(() => URL.signed("/x", { expires: 1 })) == "A signed URL's query can't have signature or expires: they're the signature's.");
  app.make((await import("@coven-js/config")).Config).set("app.url", "");
  check("no app.url: said, not a URL with nothing in front", message(() => URL.to("/x")) == "The app has no address to put in front of a path: set app.url (APP_URL).");
  app.make((await import("@coven-js/config")).Config).set("app.key", "short");
  check("a key too short to sign with, or none: said", message(() => URL.signedRoute("unsubscribe", { id: 1 })) == "The app's key is too short to sign with: run `coven key:generate` for one of 32 bytes.");
  app.make((await import("@coven-js/config")).Config).set("app.key", "");
  check("…none", message(() => URL.signedRoute("unsubscribe", { id: 1 })) == "The app has no key to sign with: run `coven key:generate`, which sets APP_KEY in .env.");
} finally {
  await client.close();
}
