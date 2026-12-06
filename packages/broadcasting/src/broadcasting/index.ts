export { default as ArrayBroadcaster } from "#broadcasting/ArrayBroadcaster";
export { default as Broadcast } from "#broadcasting/Broadcast";
export { default as BroadcastEvent } from "#broadcasting/BroadcastEvent";
export { default as BroadcastFake } from "#broadcasting/BroadcastFake";
export { default as BroadcastManager } from "#broadcasting/BroadcastManager";
export { default as BroadcastServer } from "#broadcasting/BroadcastServer";
export { default as BroadcastServiceProvider } from "#broadcasting/BroadcastServiceProvider";
export { default as LogBroadcaster } from "#broadcasting/LogBroadcaster";
export { default as NullBroadcaster } from "#broadcasting/NullBroadcaster";
export { default as WebSocketBroadcaster } from "#broadcasting/WebSocketBroadcaster";

// Something that's pushed (H38): to these channels, under this event name, with this data (JSON), to everyone listening but the socket that caused it.
export interface Broadcasted {
  readonly channels: readonly string[];
  readonly event: string;
  readonly data: unknown;
  readonly socketId: string | null;
}

// How a connection carries a broadcast to the browsers: published to the WebSocket server (`websockets`), written to the log, kept (`array`, for tests), or dropped.
export interface Broadcaster {
  broadcast(channels: readonly string[], event: string, data: unknown, socketId: string | null): Promise<void>;
}

// A connection's settings, as `config/broadcasting.ts` gives them, Laravel's config/broadcasting.php's, checked, what's left out filled in. `websockets` is Coven's
// own server (`coven websockets:start`): `key` names the app to the browser, `secret` signs what's published and who may listen (APP_KEY, hashed, if it's left
// out), `host` and `port` are where it listens, `publishUrl` where the app reaches it (that, by default), `path` the URL a browser connects to,
// `activityTimeout` the seconds a browser may be silent (it pings that often; the server closes one silent for twice as long), `maxPayload` the
// biggest message in bytes, and `allowedOrigins` the origins a browser may connect from (any, if none are listed).
export type BroadcastConnectionConfig =
  | { driver: "websockets"; key: string; secret: string | null; host: string; port: number; publishUrl: string | null; path: string; activityTimeout: number; maxPayload: number; allowedOrigins: readonly string[] }
  | { driver: "log" }
  | { driver: "array" }
  | { driver: "null" };

export interface BroadcastingConfig {
  default: string;
  connections: Readonly<Record<string, BroadcastConnectionConfig>>;
  // The file that says who may listen to which private channel, from the app's base path.
  channels: string;
}

// Decides whether a user may listen to a private channel, given the user and what the channel's name had in its `{braces}`: a function of
// `Broadcast.channel("user.{id}", (user, id) => user.id == Number(id))`.
export type ChannelAuthoriser = (user: never, ...params: string[]) => boolean | Promise<boolean>;

// An event that says where it's pushed (Laravel's ShouldBroadcast): the channels (`private-user.7`, or `orders` for a public one); optionally the name it goes by (its
// class's otherwise) and what it carries (its own properties otherwise).
export interface Broadcastable {
  broadcastOn(): readonly string[];
  broadcastAs?(): string;
  broadcastWith?(): unknown;
}

export interface BroadcastServerOptions {
  readonly key: string;
  readonly secret: string;
  readonly host: string;
  readonly port: number;
  readonly path: string;
  readonly activityTimeout: number;
  readonly maxPayload: number;
  readonly allowedOrigins: readonly string[];
  // Told what's happening, line by line.
  readonly output?: (line: string) => void;
}

// A websockets connection's configuration.
export type WebSocketsConnectionConfig = Extract<BroadcastConnectionConfig, { driver: "websockets" }>;
