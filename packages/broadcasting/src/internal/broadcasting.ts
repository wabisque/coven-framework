import { createHmac, timingSafeEqual } from "node:crypto";
import type { Application } from "@coven-js/foundation";
import type { WebSocketConnection } from "@coven-js/websockets";
import type { Broadcastable, BroadcastConnectionConfig, BroadcastingConfig } from "#broadcasting";

let facadeApp: Application | null = null;

// The app the Broadcast facade works through: the one that last registered BroadcastServiceProvider.
export function setBroadcastApplication(app: Application) {
  facadeApp = app;
}

export function broadcastApplication() {
  if(!facadeApp)
    throw new Error("Broadcast has no app to work through: register BroadcastServiceProvider with the app first.");

  return facadeApp;
}

// What a browser must prove to listen to a private channel: the HMAC-SHA256 of its socket's id and the channel's name, in hex, under the secret.
export function channelSignature(secret: string, socketId: string, channel: string): string {
  return createHmac("sha256", secret).update(`${socketId}:${channel}`).digest("hex");
}

// What the app proves to the server of something it publishes: the HMAC-SHA256 of the time and the body.
export function publishSignature(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

// Two texts equal, in time that doesn't tell where they differ.
export function safeEqual(first: string, second: string): boolean {
  const a = Buffer.from(first);
  const b = Buffer.from(second);

  return a.length == b.length && timingSafeEqual(a, b);
}

// A secret to sign with: the one configured, or one made of the app's key, hashed so the key itself isn't what's shared.
export function secretOf(connection: Extract<BroadcastConnectionConfig, { driver: "websockets" }>, appKey: unknown): string {
  if(connection.secret)
    return connection.secret;

  if(typeof appKey != "string" || !appKey)
    throw new Error("Broadcasting over websockets needs a secret to sign with: set broadcasting.connections.websockets.secret, or the app's key (APP_KEY, which `coven key:generate` makes).");

  return createHmac("sha256", appKey).update("coven-broadcasting").digest("hex");
}

// A channel's name as a pattern, `user.{id}` → /^user\.([^.]+)$/, with the names of what's in its braces.
export function patternOf(pattern: string): { regex: RegExp; names: string[] } {
  const names: string[] = [];
  const source = pattern.split(/(\{\w+\})/).map((part) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];

    if(name === undefined)
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    names.push(name);

    return "([^.]+)";
  }).join("");

  return { regex: new RegExp(`^${source}$`), names };
}

// A channel's name as the server takes it: letters, digits and `_-=@,.;`, up to 200.
export const CHANNEL_NAME = /^[A-Za-z0-9_\-=@,.;]{1,200}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value == "object" && value !== null && !Array.isArray(value);

// The broadcasting configuration, checked; with none, nothing's broadcast (`null`).
export function broadcastingConfigOf(value: unknown): BroadcastingConfig {
  const config = value === undefined ? {} : value;

  if(!isRecord(config))
    throw new Error("The broadcasting configuration must be an object: config/broadcasting.ts's default export.");

  const { default: name = "null", connections = { null: { driver: "null" } }, channels = "routes/channels.ts" } = config;

  if(!isRecord(connections))
    throw new Error("The broadcasting configuration's connections must be an object of each connection's settings.");

  const checked: Record<string, BroadcastConnectionConfig> = {};

  for(const [key, settings] of Object.entries(connections))
    checked[key] = connectionConfigOf(key, settings);

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The broadcasting configuration's default must name one of its connections (${Object.keys(checked).join(", ")}).`);

  if(typeof channels != "string" || !channels)
    throw new Error("The broadcasting configuration's channels must be the path of the file that authorises channels, from the app's base path.");

  return { default: name, connections: checked, channels };
}

function connectionConfigOf(key: string, settings: unknown): BroadcastConnectionConfig {
  const at = `The broadcasting configuration's connections.${key}`;
  const driver = isRecord(settings) ? settings.driver : undefined;

  if(!isRecord(settings) || (driver !== "websockets" && driver !== "log" && driver !== "array" && driver !== "null"))
    throw new Error(`${at}.driver must be "websockets", "log", "array" or "null".`);

  if(driver != "websockets")
    return { driver };

  const text = (field: string, fallback: string | null): string | null => {
    const given = settings[field];

    if(given === undefined || given === null || given === "")
      return fallback;

    if(typeof given != "string")
      throw new Error(`${at}.${field} must be text.`);

    return given;
  };
  const number = (field: string, fallback: number, min: number): number => {
    const given = settings[field];
    const value = given === undefined || given === null || given === "" ? fallback : Number(given);

    if(!Number.isInteger(value) || value < min)
      throw new Error(`${at}.${field} must be a whole number, ${min} or more.`);

    return value;
  };
  const origins = settings.allowedOrigins ?? [];

  if(!Array.isArray(origins) || origins.some((origin) => typeof origin != "string"))
    throw new Error(`${at}.allowedOrigins must be a list of origins, as https://ledger.example.`);

  const path = text("path", "/ws") ?? "/ws";

  if(!path.startsWith("/"))
    throw new Error(`${at}.path must start with a /.`);

  return {
    driver,
    key: text("key", "coven") ?? "coven",
    secret: text("secret", null),
    host: text("host", "127.0.0.1") ?? "127.0.0.1",
    port: number("port", 7778, 0),
    publishUrl: text("publishUrl", null),
    path,
    activityTimeout: number("activityTimeout", 30, 1),
    maxPayload: number("maxPayload", 65_536, 1),
    allowedOrigins: origins.filter((origin): origin is string => typeof origin == "string"),
  };
}

// What the server keeps of each connection.
export interface BroadcastClient {
  readonly connection: WebSocketConnection;
  readonly channels: Set<string>;
  lastSeen: number;
}

export const MOST_CHANNELS = 100;
export const MOST_BODY = 1_048_576;
export const TOLERANCE = 300;

export function isBroadcastable(event: object): event is Broadcastable {
  return "broadcastOn" in event && typeof event.broadcastOn == "function";
}
