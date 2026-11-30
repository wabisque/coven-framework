import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { WebSocketServer } from "@coven-js/websockets";
import type { WebSocketConnection } from "@coven-js/websockets";
import type { BroadcastServerOptions } from "#broadcasting";
import { CHANNEL_NAME, channelSignature, MOST_BODY, MOST_CHANNELS, publishSignature, safeEqual, TOLERANCE } from "#internal/broadcasting";
import type { BroadcastClient as Client } from "#internal/broadcasting";

// The WebSocket server of broadcasting (H38), as Laravel's Reverb is: browsers connect to `path` and subscribe to channels; the app, and its queue workers,
// publish to them by a signed POST to `/apps/events`. It's a process of its own (`coven websockets:start`), and it never reads a session or the database.
//
// What a browser and the server say, as JSON `{ event, channel?, data }`:
//   server → `coven:connection_established` { socket_id, activity_timeout }          once it's connected
//   browser → `coven:subscribe` { channel, auth? }  → `coven:subscription_succeeded`   a public channel needs no `auth`; a `private-` one needs
//             what the app's POST /broadcasting/auth signed for this socket and channel: `key:hmac`
//   browser → `coven:unsubscribe` { channel };  `coven:ping` → `coven:pong`               silent for twice the activity timeout, it's closed (4201)
//   server → `coven:error` { code, message }                                         4001 not JSON or no event, 4002 an event it doesn't know,
//                                                                                  4003 a channel name it won't take, 4004 too many channels, 4009 not authorised
//   server → <the event's name> on <channel> { … }                                 what was published
// Published: POST /apps/events { name, channels, data, socket_id? } with X-Coven-Timestamp (seconds, within five minutes) and X-Coven-Signature, the HMAC-SHA256
// of "timestamp.body" under the secret; every subscriber of those channels but `socket_id` gets it. GET /health says it's there.
export default class BroadcastServer {
  private readonly options: BroadcastServerOptions;
  private readonly http: Server;
  private readonly sockets: WebSocketServer;
  private readonly clients = new Map<WebSocketConnection, Client>();
  private readonly channels = new Map<string, Set<Client>>();
  private timer: NodeJS.Timeout | null = null;

  constructor(options: BroadcastServerOptions) {
    this.options = options;
    this.sockets = new WebSocketServer({ maxPayload: options.maxPayload, allowedOrigins: options.allowedOrigins });
    this.http = createServer((request, response) => void this.serve(request, response));
    this.http.on("upgrade", (request, socket, head) => {
      if(new URL(request.url ?? "/", "http://x").pathname != this.options.path) {
        socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
        socket.destroy();

        return;
      }

      const connection = this.sockets.upgrade(request, socket, head);

      if(connection)
        this.connected(connection);
    });
  }

  // Listens: the port it got (0 asks for a free one).
  async start(): Promise<number> {
    await new Promise<void>((resolve, reject) => {
      this.http.once("error", reject);
      this.http.listen(this.options.port, this.options.host, () => {
        this.http.removeListener("error", reject);
        resolve();
      });
    });

    const interval = Math.max(100, this.options.activityTimeout * 500);

    this.timer = setInterval(() => this.closeIdle(), interval);
    this.timer.unref();

    const address = this.http.address();

    return typeof address == "object" && address ? address.port : this.options.port;
  }

  // Closes every connection (1001, going away) and stops listening.
  async stop(): Promise<void> {
    if(this.timer)
      clearInterval(this.timer);

    for(const client of this.clients.values())
      client.connection.close(1001, "The server is stopping.");

    await new Promise((resolve) => setTimeout(resolve, 50));

    for(const client of this.clients.values())
      client.connection.terminate();

    const closed = new Promise<void>((resolve) => this.http.close(() => resolve()));

    this.http.closeAllConnections();

    await closed;
  }

  get connections(): number {
    return this.clients.size;
  }

  // How many are subscribed to a channel.
  subscribers(channel: string): number {
    return this.channels.get(channel)?.size ?? 0;
  }

  // ---------- Browsers ----------

  private connected(connection: WebSocketConnection): void {
    const client: Client = { connection, channels: new Set(), lastSeen: Date.now() };

    this.clients.set(connection, client);
    this.options.output?.(`Connected: ${connection.id}`);
    connection.onMessage = (text) => this.message(client, text);
    connection.onClose = () => {
      for(const channel of client.channels)
        this.leave(client, channel);

      this.clients.delete(connection);
      this.options.output?.(`Disconnected: ${connection.id}`);
    };
    this.reply(client, "coven:connection_established", { socket_id: connection.id, activity_timeout: this.options.activityTimeout });
  }

  private message(client: Client, text: string): void {
    client.lastSeen = Date.now();

    let message: unknown;

    try {
      message = JSON.parse(text);
    } catch {
      return this.fail(client, 4001, "That isn't JSON.");
    }

    if(typeof message != "object" || message === null || !("event" in message) || typeof message.event != "string")
      return this.fail(client, 4001, "A message is { event, data }.");

    const data: unknown = "data" in message ? message.data : undefined;
    const given = typeof data == "object" && data !== null ? data as Record<string, unknown> : {};

    switch(message.event) {
      case "coven:ping":
        return this.reply(client, "coven:pong", {});
      case "coven:subscribe":
        return this.subscribe(client, given);
      case "coven:unsubscribe":
        if(typeof given.channel == "string")
          this.leave(client, given.channel);

        return;
      default:
        return this.fail(client, 4002, `${message.event} isn't an event this takes.`);
    }
  }

  private subscribe(client: Client, data: Record<string, unknown>): void {
    const channel = data.channel;

    if(typeof channel != "string" || !CHANNEL_NAME.test(channel))
      return this.fail(client, 4003, "That isn't a channel name.");

    if(channel.startsWith("presence-"))
      return this.fail(client, 4003, "Presence channels aren't supported.", channel);

    if(!client.channels.has(channel) && client.channels.size >= MOST_CHANNELS)
      return this.fail(client, 4004, `Listening to more than ${MOST_CHANNELS} channels isn't allowed.`, channel);

    if(channel.startsWith("private-")) {
      const [key = "", signature = ""] = typeof data.auth == "string" ? data.auth.split(":") : [];
      const expected = channelSignature(this.options.secret, client.connection.id, channel);

      if(key != this.options.key || !safeEqual(signature, expected))
        return this.fail(client, 4009, "That channel needs authorising by the app.", channel);
    }

    client.channels.add(channel);

    const members = this.channels.get(channel) ?? new Set<Client>();

    members.add(client);
    this.channels.set(channel, members);
    this.reply(client, "coven:subscription_succeeded", {}, channel);
  }

  private leave(client: Client, channel: string): void {
    client.channels.delete(channel);

    const members = this.channels.get(channel);

    members?.delete(client);

    if(members && !members.size)
      this.channels.delete(channel);
  }

  private closeIdle(): void {
    const limit = Date.now() - this.options.activityTimeout * 2000;

    for(const client of this.clients.values())
      if(client.lastSeen < limit)
        client.connection.close(4201, "Silent for too long.");
  }

  private reply(client: Client, event: string, data: unknown, channel?: string): void {
    client.connection.send(JSON.stringify(channel === undefined ? { event, data } : { event, channel, data }));
  }

  private fail(client: Client, code: number, message: string, channel?: string): void {
    this.reply(client, "coven:error", { code, message }, channel);
  }

  // ---------- The app ----------

  private async serve(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? "/", "http://x");
    const answer = (status: number, body: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(body));
    };

    try {
      if(request.method == "GET" && url.pathname == "/health")
        return answer(200, { ok: true, connections: this.clients.size, channels: this.channels.size });

      if(request.method != "POST" || url.pathname != "/apps/events")
        return answer(404, { message: "Not found." });

      const chunks: Buffer[] = [];
      let size = 0;

      for await(const chunk of request) {
        size += (chunk as Buffer).length;

        if(size > MOST_BODY)
          return answer(413, { message: "That's too much to publish at once." });

        chunks.push(chunk as Buffer);
      }

      const body = Buffer.concat(chunks).toString("utf8");
      const timestamp = String(request.headers["x-coven-timestamp"] ?? "");
      const signature = String(request.headers["x-coven-signature"] ?? "");

      if(!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE || !safeEqual(signature, publishSignature(this.options.secret, timestamp, body)))
        return answer(401, { message: "Not signed by the app." });

      const published = this.parse(body);

      if(typeof published == "string")
        return answer(400, { message: published });

      let delivered = 0;
      const message = JSON.stringify({ event: published.name, channel: "", data: published.data });

      for(const channel of published.channels) {
        const text = message.replace("\"channel\":\"\"", `"channel":${JSON.stringify(channel)}`);

        for(const client of this.channels.get(channel) ?? [])
          if(client.connection.id !== published.socketId && client.connection.send(text))
            delivered++;
      }

      this.options.output?.(`Published: ${published.name} to ${published.channels.join(", ")} (${delivered})`);

      return answer(200, { delivered });
    } catch(error) {
      return answer(500, { message: error instanceof Error ? error.message : "Something went wrong." });
    }
  }

  private parse(body: string): string | { name: string; channels: string[]; data: unknown; socketId: string | null } {
    let value: unknown;

    try {
      value = JSON.parse(body);
    } catch {
      return "The body isn't JSON.";
    }

    if(typeof value != "object" || value === null)
      return "The body must be { name, channels, data }.";

    const { name, channels, data, socket_id: socketId } = value as Record<string, unknown>;

    if(typeof name != "string" || !name || name.length > 200)
      return "name must be the event's name, up to 200 characters.";

    if(!Array.isArray(channels) || !channels.length || channels.length > 100 || !channels.every((channel): channel is string => typeof channel == "string" && CHANNEL_NAME.test(channel)))
      return "channels must be a list of up to 100 channel names.";

    if(socketId !== undefined && socketId !== null && typeof socketId != "string")
      return "socket_id must be text.";

    return { name, channels, data, socketId: typeof socketId == "string" ? socketId : null };
  }
}
