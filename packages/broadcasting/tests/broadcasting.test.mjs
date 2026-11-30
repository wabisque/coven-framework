// Broadcasting (H38): the WebSocket server — connecting, subscribing to public and private channels (a signature for the socket and channel, or refused),
// what's published to it (signed, fresh, well formed) reaching those subscribed and not the socket that caused it, pings, what a client may
// get wrong, idle connections closed; the manager — channel patterns and who may listen, the signature, the connections; the queued job and the events that
// say where they go; the auth route's handler; the fake; the channels file; the command; the configuration. Over a real server, with Node's own
// WebSocket as the browser.
import { AssertionError } from "node:assert";
import { createHmac } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { Dispatcher, EventServiceProvider } = await import("@coven-js/events");
const { QueueServiceProvider, Worker } = await import("@coven-js/queue");
const { Broadcast, BroadcastEvent, BroadcastFake, BroadcastManager, BroadcastServer, BroadcastServiceProvider, WebSocketBroadcaster } = await import("@coven-js/broadcasting");
const { broadcastingConfigOf, channelSignature, patternOf, publishSignature, secretOf } = await import("@coven-js/broadcasting/internal/broadcasting");

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const waitFor = async (condition, ms = 3000) => { for(let waited = 0; waited < ms && !condition(); waited += 10) await wait(10); return condition(); };
const throws = async run => {
  try {
    await run();

    return null;
  } catch(error) {
    return error.message;
  }
};
const SECRET = "test-secret";
const KEY = "ledger";

// ---------- The server ----------
const server = new BroadcastServer({ key: KEY, secret: SECRET, host: "127.0.0.1", port: 0, path: "/ws", activityTimeout: 1, maxPayload: 4000, allowedOrigins: [] });
const port = await server.start();
const base = `http://127.0.0.1:${port}`;

// A browser: its messages in order, what it can send.
const browser = async () => {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const messages = [];
  const closes = [];

  socket.addEventListener("message", event => messages.push(JSON.parse(event.data)));
  socket.addEventListener("close", event => closes.push([event.code, event.reason]));
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve); socket.addEventListener("error", reject); });
  await waitFor(() => messages.length > 0);

  const send = (event, data) => socket.send(JSON.stringify({ event, data }));

  return { socket, messages, closes, send, id: messages[0].data.socket_id, last: () => messages.at(-1), count: event => messages.filter(message => message.event == event).length };
};
const publish = async (body, { secret = SECRET, timestamp = String(Math.floor(Date.now() / 1000)), sign = true } = {}) => {
  const text = typeof body == "string" ? body : JSON.stringify(body);
  const response = await fetch(`${base}/apps/events`, { method: "POST", headers: { "Content-Type": "application/json", ...sign ? { "X-Coven-Timestamp": timestamp, "X-Coven-Signature": publishSignature(secret, timestamp, text) } : {} }, body: text });

  return { status: response.status, json: await response.json() };
};
const authFor = (socketId, channel, secret = SECRET, key = KEY) => `${key}:${channelSignature(secret, socketId, channel)}`;

const first = await browser();
check("a browser connects, and is told its socket's id and the activity timeout", first.messages[0].event == "coven:connection_established" && /^\d+\.\d+$/.test(first.id) && first.messages[0].data.activity_timeout == 1 && server.connections == 1, JSON.stringify(first.messages[0]));

first.send("coven:subscribe", { channel: "orders" });
await waitFor(() => first.count("coven:subscription_succeeded") == 1);
const sent = await publish({ name: "InvoicePaid", channels: ["orders"], data: { id: 4, total: 120 } });
await waitFor(() => first.count("InvoicePaid") == 1);
check("a public channel needs no proof: subscribed, and what's published to it arrives as its event, on its channel, with its data", first.messages.find(message => message.event == "coven:subscription_succeeded").channel == "orders" && JSON.stringify(first.messages.find(message => message.event == "InvoicePaid")) == '{"event":"InvoicePaid","channel":"orders","data":{"id":4,"total":120}}' && sent.status == 200 && sent.json.delivered == 1 && server.subscribers("orders") == 1);

first.send("coven:subscribe", { channel: "private-user.7" });
await waitFor(() => first.count("coven:error") == 1);
check("a private channel without proof is refused: 4009, on that channel", first.last().data.code == 4009 && first.last().channel == "private-user.7" && server.subscribers("private-user.7") == 0);
first.send("coven:subscribe", { channel: "private-user.7", auth: authFor("999.999", "private-user.7") });
first.send("coven:subscribe", { channel: "private-user.7", auth: authFor(first.id, "private-user.8") });
first.send("coven:subscribe", { channel: "private-user.7", auth: authFor(first.id, "private-user.7", "another-secret") });
first.send("coven:subscribe", { channel: "private-user.7", auth: authFor(first.id, "private-user.7", SECRET, "someone") });
first.send("coven:subscribe", { channel: "private-user.7", auth: "nonsense" });
await waitFor(() => first.count("coven:error") == 6);
check("…a signature made for another socket, another channel, under another secret or another key, or one that isn't one: each refused", first.count("coven:error") == 6 && server.subscribers("private-user.7") == 0);
first.send("coven:subscribe", { channel: "private-user.7", auth: authFor(first.id, "private-user.7") });
await waitFor(() => first.count("coven:subscription_succeeded") == 2);
await publish({ name: "notification", channels: ["private-user.7"], data: { message: "Hello" } });
await waitFor(() => first.count("notification") == 1);
check("…the app's signature for this socket and this channel lets it in, and what's published to the channel reaches it", server.subscribers("private-user.7") == 1 && first.messages.find(message => message.event == "notification").data.message == "Hello");

// Two browsers, the sender left out, several channels, unsubscribing.
const second = await browser();
second.send("coven:subscribe", { channel: "orders" });
second.send("coven:subscribe", { channel: "invoices" });
await waitFor(() => second.count("coven:subscription_succeeded") == 2);
first.messages.length = 0;
const both = await publish({ name: "Seen", channels: ["orders", "invoices"], data: 1 });
await waitFor(() => second.count("Seen") == 2 && first.count("Seen") == 1);
check("a publish to several channels reaches each subscriber once for each channel they're on; the count says how many were delivered", first.count("Seen") == 1 && second.count("Seen") == 2 && both.json.delivered == 3, JSON.stringify(both.json));
second.messages.length = 0;
first.messages.length = 0;
const excluded = await publish({ name: "Mine", channels: ["orders"], data: {}, socket_id: first.id });
await waitFor(() => second.count("Mine") == 1);
await wait(50);
check("…`socket_id` leaves out the socket that caused it", first.count("Mine") == 0 && second.count("Mine") == 1 && excluded.json.delivered == 1);
second.send("coven:unsubscribe", { channel: "orders" });
await waitFor(() => server.subscribers("orders") == 1);
second.messages.length = 0;
await publish({ name: "After", channels: ["orders", "invoices"], data: {} });
await waitFor(() => second.count("After") == 1);
await wait(30);
check("coven:unsubscribe: what's published after doesn't arrive on the channel they left, and does on the one they didn't", second.count("After") == 1 && second.messages.find(message => message.event == "After").channel == "invoices");

// What a publish must be.
const unsigned = await publish({ name: "X", channels: ["orders"], data: {} }, { sign: false });
const forged = await publish({ name: "X", channels: ["orders"], data: {} }, { secret: "not-it" });
const stale = await publish({ name: "X", channels: ["orders"], data: {} }, { timestamp: String(Math.floor(Date.now() / 1000) - 600) });
check("a publish the app didn't sign — none, under another secret, or from ten minutes ago — is a 401", unsigned.status == 401 && forged.status == 401 && stale.status == 401);
const bad = [await publish("not json"), await publish({ channels: ["orders"], data: {} }), await publish({ name: "X", channels: [], data: {} }), await publish({ name: "X", channels: ["has space"], data: {} }), await publish({ name: "X", channels: ["a".repeat(201)], data: {} }), await publish({ name: "X", channels: ["orders"], data: {}, socket_id: 7 })];
check("…one that's signed but isn't a publish: a 400 saying what's wrong", bad.every(answer => answer.status == 400 && typeof answer.json.message == "string") && bad[0].json.message == "The body isn't JSON." && bad[1].json.message.startsWith("name must be"));
const health = await (await fetch(`${base}/health`)).json();
const elsewhere = await fetch(`${base}/nowhere`);
check("GET /health says it's there and how many are connected and listened to; anything else is a 404", health.ok === true && health.connections == 2 && health.channels >= 2 && elsewhere.status == 404);

// Pings and what a client gets wrong.
first.messages.length = 0;
first.send("coven:ping", {});
await waitFor(() => first.count("coven:pong") == 1);
first.socket.send("not json");
first.send("coven:nothing", {});
first.socket.send(JSON.stringify([1, 2]));
first.send("coven:subscribe", { channel: "bad channel!" });
first.send("coven:subscribe", { channel: "presence-room" });
await waitFor(() => first.count("coven:error") == 5);
check("coven:ping is answered; not JSON and not a message are 4001, an event it doesn't know 4002, a channel name it won't take 4003 — presence channels too, which this doesn't have", first.count("coven:pong") == 1 && first.messages.filter(message => message.event == "coven:error").map(message => message.data.code).join() == "4001,4002,4001,4003,4003", first.messages.filter(message => message.event == "coven:error").map(message => message.data.code).join());
const crowded = await browser();

for(let index = 0; index < 101; index++)
  crowded.send("coven:subscribe", { channel: `room.${index}` });

await waitFor(() => crowded.count("coven:error") == 1 && crowded.count("coven:subscription_succeeded") == 100);
check("a client may listen to 100 channels, and the 101st is a 4004", crowded.last().data.code == 4004 && crowded.last().channel == "room.100" && crowded.count("coven:subscription_succeeded") == 100);
crowded.socket.close();
await waitFor(() => server.connections == 2);
check("when a client goes, what it listened to goes with it", server.connections == 2 && server.subscribers("room.5") == 0);
const wrongPath = await new Promise(resolve => { const socket = new WebSocket(`ws://127.0.0.1:${port}/elsewhere`); socket.addEventListener("error", () => resolve("refused")); socket.addEventListener("open", () => resolve("open")); });
check("a connection to another path than the server's is refused", wrongPath == "refused");
// Idle: a client that says nothing is closed after twice the activity timeout (1 second here, so two); one that pings isn't.
const quiet = await browser();
const chatty = await browser();
const pinger = setInterval(() => chatty.send("coven:ping", {}), 400);
await waitFor(() => quiet.closes.length == 1, 5000);
clearInterval(pinger);
check("a client silent for twice the activity timeout is closed, 4201; one that keeps pinging isn't", quiet.closes[0]?.[0] == 4201 && chatty.closes.length == 0 && chatty.socket.readyState == 1, JSON.stringify(quiet.closes));
chatty.socket.close();
// ---------- The manager ----------
const config = { app: { key: "base64:abc", name: "Ledger" }, broadcasting: { default: "array", connections: { array: { driver: "array" }, websockets: { driver: "websockets", key: KEY, secret: SECRET, host: "127.0.0.1", port }, log: { driver: "log" }, null: { driver: "null" } } }, queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: [] } };
const make = (settings = config, providers = []) => new Application({ providers: [QueueServiceProvider, EventServiceProvider, BroadcastServiceProvider, ...providers], config: settings });
const app = make();
await app.boot();
const manager = app.make(BroadcastManager);

manager.channel("user.{id}", (user, id) => String(user.id) === id);
manager.channel("organisation.{organisation}.invoices.{invoice}", (user, organisation, invoice) => user.organisations.includes(Number(organisation)) && invoice != "0");
check("who may listen to which private channel: a pattern with `{braces}` given to a function of the user and what they held; the first that matches decides", await manager.authorise({ id: 7 }, "private-user.7") === true && await manager.authorise({ id: 7 }, "private-user.8") === false && await manager.authorise({ id: 1, organisations: [3] }, "private-organisation.3.invoices.12") === true && await manager.authorise({ id: 1, organisations: [3] }, "private-organisation.4.invoices.12") === false && await manager.authorise({ id: 1, organisations: [3] }, "private-organisation.3.invoices.0") === false);
check("…a channel no pattern matches, or one that isn't private, is no one's", await manager.authorise({ id: 7 }, "private-nothing.7") === false && await manager.authorise({ id: 7 }, "user.7") === false && await manager.authorise({ id: 7 }, "private-user.7.extra") === false);
check("a pattern's regular expression: dots are dots, braces are one segment", patternOf("user.{id}").regex.test("user.7") && !patternOf("user.{id}").regex.test("userx7") && !patternOf("user.{id}").regex.test("user.7.8") && patternOf("a.{b}.c.{d}").names.join() == "b,d");
const signature = manager.signature("12.34", "private-user.7");
check("the signature a browser is given: the key, and the HMAC of its socket and channel under the secret — which the server accepts", signature == `${KEY}:${createHmac("sha256", SECRET).update("12.34:private-user.7").digest("hex")}` && signature == authFor("12.34", "private-user.7"));
check("the secret: the one configured, or one made of the app's key, hashed; none is an error that says so", secretOf({ secret: "x" }, "k") == "x" && secretOf({ secret: null }, "base64:abc") == createHmac("sha256", "base64:abc").update("coven-broadcasting").digest("hex") && secretOf({ secret: null }, "base64:abc") !== "base64:abc" && (() => { try { secretOf({ secret: null }, ""); return null; } catch(error) { return error.message; } })()?.startsWith("Broadcasting over websockets needs a secret"));

// Queued: a worker publishes.
await Broadcast.event(["private-user.7"], "InvoicePaid", { id: 4 }, "1.2");
check("Broadcast.event(): queued, for a worker; nothing's pushed yet", app.make(manager.constructor).connection().broadcasts.length == 0);
await new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01 });
check("…the worker publishes it on the default connection: its channels, its name, its data, the socket it caused", JSON.stringify(manager.connection().broadcasts) == '[{"channels":["private-user.7"],"event":"InvoicePaid","data":{"id":4},"socketId":"1.2"}]', JSON.stringify(manager.connection().broadcasts));
check("the queued job: four tries, backing off 2, 10 and 30 seconds", new BroadcastEvent([], "x", {}).tries == 4 && JSON.stringify(new BroadcastEvent([], "x", {}).backoff) == "[2,10,30]");

// Events that say where they go.
class InvoicePaid {
  constructor(id, total) {
    this.id = id;
    this.total = total;
  }

  broadcastOn() {
    return [`private-organisation.${this.id}`];
  }
}

class Renamed {
  constructor() {
    this.secret = "never sent";
  }

  broadcastOn() {
    return ["orders"];
  }

  broadcastAs() {
    return "order.renamed";
  }

  broadcastWith() {
    return { public: true };
  }
}

class Quiet {}

manager.connection().broadcasts.length = 0;
await app.make(Dispatcher).dispatch(new InvoicePaid(3, 120));
await app.make(Dispatcher).dispatch(new Renamed());
await app.make(Dispatcher).dispatch(new Quiet());
await new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01 });
check("an event with a broadcastOn() is broadcast when it's dispatched, through the queue — by its class's name with its own properties, or by broadcastAs() and broadcastWith(); one without is nothing to broadcast", JSON.stringify(manager.connection().broadcasts.map(each => [each.channels, each.event, each.data])) == '[[["private-organisation.3"],"InvoicePaid",{"id":3,"total":120}],[["orders"],"order.renamed",{"public":true}]]', JSON.stringify(manager.connection().broadcasts));

// The auth route's handler.
const requestOf = (user, input) => ({ user: async () => user, string: name => input[name] ?? "" });
const refused = async (user, input) => { try { await Broadcast.authenticate(requestOf(user, input)); return null; } catch(error) { return `${error.status} ${error.message}`; } };
check("the auth route's handler: a signature for a private channel the user may listen to", JSON.stringify(await Broadcast.authenticate(requestOf({ id: 7 }, { socket_id: "12.34", channel_name: "private-user.7" }))) == JSON.stringify({ auth: authFor("12.34", "private-user.7") }));
check("…no one signed in 401; a channel they may not listen to 403; a public one, which needs none, 403; a socket id that isn't one 422", await refused(null, { socket_id: "1.2", channel_name: "private-user.7" }) == "401 Unauthenticated." && await refused({ id: 7 }, { socket_id: "1.2", channel_name: "private-user.8" }) == "403 You can't listen to that channel." && await refused({ id: 7 }, { socket_id: "1.2", channel_name: "orders" }) == "403 Only a private channel needs authorising." && await refused({ id: 7 }, { socket_id: "nope", channel_name: "private-user.7" }) == "422 socket_id isn't a socket's id.");

// The WebSocket broadcaster, against the real server.
{
  const listener = await browser();

  listener.send("coven:subscribe", { channel: "orders" });
  await waitFor(() => listener.count("coven:subscription_succeeded") == 1);
  await new WebSocketBroadcaster(`${base}/`, SECRET).broadcast(["orders"], "FromTheApp", { ok: true }, null);
  await waitFor(() => listener.count("FromTheApp") == 1);
  check("the websockets connection publishes to the server, signed, and a browser listening gets it", listener.messages.find(message => message.event == "FromTheApp").data.ok === true);
  check("…a refusal or a server that isn't there is an error, which a queued broadcast tries again", (await throws(() => new WebSocketBroadcaster(base, "wrong").broadcast(["orders"], "X", {}, null)))?.includes("answered 401") && (await throws(() => new WebSocketBroadcaster("http://127.0.0.1:1", SECRET).broadcast(["orders"], "X", {}, null)))?.includes("couldn't be reached"));
  listener.socket.close();
}
// The fake.
{
  const fake = Broadcast.fake();

  check("Broadcast.fake(): nothing broadcast yet; the channels authorised before still are", !throwsAssertion(() => fake.assertNothingBroadcast()) && fake instanceof BroadcastFake && await fake.authorise({ id: 7 }, "private-user.7") === true);
  await Broadcast.event(["private-user.7"], "Pushed", { n: 1 });
  await app.make(Dispatcher).dispatch(new InvoicePaid(9, 5));
  check("…what's broadcast — an event or Broadcast.event() — kept, not sent", fake.broadcasts.length == 2 && fake.broadcasts[1].channels[0] == "private-organisation.9");
  check("…assertBroadcast(), with a check; assertBroadcastOn(); assertBroadcastTimes(); assertNotBroadcast()", !throwsAssertion(() => fake.assertBroadcast("Pushed", each => each.data.n == 1)) && !throwsAssertion(() => fake.assertBroadcastOn("private-organisation.9", "InvoicePaid")) && !throwsAssertion(() => fake.assertBroadcastOn("private-user.7")) && !throwsAssertion(() => fake.assertBroadcastTimes("Pushed", 1)) && !throwsAssertion(() => fake.assertNotBroadcast("Other")));
  check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertBroadcast("Other")) && throwsAssertion(() => fake.assertBroadcast("Pushed", each => each.data.n == 2)) && throwsAssertion(() => fake.assertBroadcastOn("orders")) && throwsAssertion(() => fake.assertBroadcastTimes("Pushed", 2)) && throwsAssertion(() => fake.assertNotBroadcast("Pushed")) && throwsAssertion(() => fake.assertNothingBroadcast()));
  fake.restore();
  check("restore() puts the app's own manager back", app.make(BroadcastManager) === manager);
}
// ---------- The channels file, the command, the configuration ----------
{
  const base2 = await mkdtemp(join(tmpdir(), "coven-broadcasting-"));
  const loaded = async files => {
    const root = await mkdtemp(join(base2, "app-"));

    await mkdir(join(root, "routes"), { recursive: true });

    for(const [name, contents] of Object.entries(files))
      await writeFile(join(root, "routes", name), contents);

    const application = new Application({ basePath: root, providers: [QueueServiceProvider, EventServiceProvider, BroadcastServiceProvider], config });

    return { application, boot: () => application.boot() };
  };
  const good = await loaded({ "channels.ts": 'export default function(broadcast) { broadcast.channel("team.{id}", (user, id) => user.team == id); }\n' });

  await good.boot();
  check("routes/channels.ts: a function given the manager, which says who may listen; read when the app boots", await good.application.make(BroadcastManager).authorise({ team: "5" }, "private-team.5") === true && await good.application.make(BroadcastManager).authorise({ team: "5" }, "private-team.6") === false);
  const none = await loaded({});
  const wrong = await loaded({ "channels.ts": "export default 42;\n" });
  check("…no file is no channels; one that doesn't export a function is an error saying what it should", await throws(() => none.boot()) === null && (await throws(() => wrong.boot()))?.includes("must export a function by default, which is given the broadcasting"));

  const out = { text: "", write(chunk) { out.text += chunk; } };
  const commandApp = make({ ...config, broadcasting: { ...config.broadcasting, default: "websockets", connections: { websockets: { driver: "websockets", key: KEY, secret: SECRET, host: "127.0.0.1", port: 0 } } } });
  const running = new ConsoleKernel(commandApp, { stdout: out, stderr: out }).handle(["websockets:start"]);

  await waitFor(() => out.text.includes("listening on"));
  const commandPort = out.text.match(/ws:\/\/127\.0\.0\.1:(\d+)\/ws/)?.[1];
  const live = new WebSocket(`ws://127.0.0.1:${commandPort}/ws`);
  const gone = [];

  live.addEventListener("close", event => gone.push(event.code));
  await new Promise(resolve => live.addEventListener("open", resolve));

  process.emit("SIGINT");

  const code = await running;
  await waitFor(() => gone.length == 1);
  check("websockets:start: the server listens, takes a browser, and on SIGINT closes its connections (1001) and ends with 0", code == 0 && gone[0] == 1001 && out.text.includes("The WebSocket server has stopped.") && out.text.includes("Connected:"), out.text);
  const bare = make({ ...config, broadcasting: { default: "array", connections: { array: { driver: "array" } } } });
  const bareOut = { text: "", write(chunk) { bareOut.text += chunk; } };
  const bareCode = await new ConsoleKernel(bare, { stdout: bareOut, stderr: bareOut }).handle(["websockets:start"]);
  check("…with no websockets connection configured it says so", bareCode == 1 && bareOut.text.includes("There's no websockets connection in the broadcasting configuration."), bareOut.text);
}

const refusal = value => {
  try {
    broadcastingConfigOf(value);

    return null;
  } catch(error) {
    return error.message;
  }
};

check("the configuration: nothing's broadcast with none; a websockets connection's defaults", broadcastingConfigOf(undefined).default == "null" && JSON.stringify(broadcastingConfigOf({ default: "w", connections: { w: { driver: "websockets", port: "7778" } } }).connections.w) == '{"driver":"websockets","key":"coven","secret":null,"host":"127.0.0.1","port":7778,"publishUrl":null,"path":"/ws","activityTimeout":30,"maxPayload":65536,"allowedOrigins":[]}');
check("…what it can't be: said", refusal({ connections: { x: { driver: "pusher" } } }) == `The broadcasting configuration's connections.x.driver must be "websockets", "log", "array" or "null".` && refusal({ default: "nope" }) == "The broadcasting configuration's default must name one of its connections (null)." && refusal({ default: "w", connections: { w: { driver: "websockets", port: 0.5 } } }) == "The broadcasting configuration's connections.w.port must be a whole number, 0 or more." && refusal({ default: "w", connections: { w: { driver: "websockets", path: "ws" } } }) == "The broadcasting configuration's connections.w.path must start with a /." && refusal({ default: "w", connections: { w: { driver: "websockets", allowedOrigins: "x" } } }) == "The broadcasting configuration's connections.w.allowedOrigins must be a list of origins, as https://ledger.example." && refusal({ channels: "" }) == "The broadcasting configuration's channels must be the path of the file that authorises channels, from the app's base path." && refusal("on") == "The broadcasting configuration must be an object: config/broadcasting.ts's default export.");
check("a connection no one named, asked for: an error", await throws(() => manager.connection("nope")) == "There's no broadcasting connection named nope: the configuration has array, websockets, log, null.");

// Stopping the server closes everyone (1001).
const staying = await browser();
await server.stop();
await waitFor(() => staying.closes.length == 1);
check("stopping the server closes what's connected with 1001, going away", staying.closes[0]?.[0] == 1001 && first.socket.readyState != 1);

function throwsAssertion(run) {
  try {
    run();

    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}

