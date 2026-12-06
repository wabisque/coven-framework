import { Config } from "@coven-js/config";
import type { Application } from "@coven-js/foundation";
import { Queue } from "@coven-js/queue";
import type { Broadcaster, BroadcastingConfig, ChannelAuthoriser, WebSocketsConnectionConfig } from "#broadcasting";
import ArrayBroadcaster from "#broadcasting/ArrayBroadcaster";
import BroadcastEvent from "#broadcasting/BroadcastEvent";
import LogBroadcaster from "#broadcasting/LogBroadcaster";
import NullBroadcaster from "#broadcasting/NullBroadcaster";
import WebSocketBroadcaster from "#broadcasting/WebSocketBroadcaster";
import { channelSignature, isBroadcastable, patternOf, secretOf } from "#internal/broadcasting";

// An app's broadcasting (H38), as Laravel's BroadcastManager: the connections, each made when it's first asked for, from the configuration; who may
// listen to which private channel (`channel()`); the signature that lets a browser listen to one (`signature()`); and what's pushed — at once
// (`broadcast()`) or through the queue (`queue()`, which events and notifications use), and an event that says where it goes (`broadcastEvent()`).
export default class BroadcastManager {
  readonly config: BroadcastingConfig;
  protected readonly app: Application;
  protected readonly authorisers: { names: string[]; regex: RegExp; authorise: ChannelAuthoriser }[] = [];
  private readonly connections = new Map<string, Broadcaster>();

  constructor(app: Application, config: BroadcastingConfig) {
    this.app = app;
    this.config = config;
  }

  // Says who may listen to the private channels that match a pattern — `user.{id}` — as a function of the user and what was in the braces. The first
  // pattern that matches decides; a channel no pattern matches is no one's.
  channel(pattern: string, authorise: ChannelAuthoriser): this {
    const { regex, names } = patternOf(pattern);

    this.authorisers.push({ names, regex, authorise });

    return this;
  }

  // Whether a user may listen to a private channel (`private-user.7`).
  async authorise(user: unknown, channel: string): Promise<boolean> {
    if(!channel.startsWith("private-"))
      return false;

    const name = channel.slice("private-".length);

    for(const { regex, authorise } of this.authorisers) {
      const found = regex.exec(name);

      if(found)
        return Boolean(await (authorise as (user: unknown, ...params: string[]) => boolean | Promise<boolean>)(user, ...found.slice(1)));
    }

    return false;
  }

  // What a browser listening to a private channel sends the server, `key:signature`, once it's been authorised for its socket.
  signature(socketId: string, channel: string): string {
    const settings = this.websockets();

    return `${settings.key}:${channelSignature(secretOf(settings, this.app.make(Config).get("app.key")), socketId, channel)}`;
  }

  // The websockets connection's settings: the default connection's, if that's it, or the first there is.
  websockets(): WebSocketsConnectionConfig {
    const named = this.config.connections[this.config.default];
    const found = named?.driver == "websockets" ? named : Object.values(this.config.connections).find((each): each is WebSocketsConnectionConfig => each.driver == "websockets");

    if(!found)
      throw new Error("There's no websockets connection in the broadcasting configuration.");

    return found;
  }

  connection(name: string = this.config.default): Broadcaster {
    const made = this.connections.get(name);

    if(made)
      return made;

    const settings = this.config.connections[name];

    if(!settings)
      throw new Error(`There's no broadcasting connection named ${name}: the configuration has ${Object.keys(this.config.connections).join(", ")}.`);

    const connection = settings.driver == "websockets"
      ? new WebSocketBroadcaster(settings.publishUrl ?? `http://${settings.host == "0.0.0.0" || settings.host == "::" ? "127.0.0.1" : settings.host}:${settings.port}`, secretOf(settings, this.app.make(Config).get("app.key")))
      : settings.driver == "log"
        ? new LogBroadcaster(this.app)
        : settings.driver == "array" ? new ArrayBroadcaster() : new NullBroadcaster();

    this.connections.set(name, connection);

    return connection;
  }

  // Pushes now, on the default connection, and waits.
  broadcast(channels: readonly string[], event: string, data: unknown, socketId: string | null = null): Promise<void> {
    return this.connection().broadcast(channels, event, data, socketId);
  }

  // Has a worker push it, so what's being done doesn't wait on the server.
  queue(channels: readonly string[], event: string, data: unknown, socketId: string | null = null): Promise<void> {
    return Queue.push(new BroadcastEvent(channels, event, data, socketId));
  }

  // An event that says where it goes (`broadcastOn()`) is queued to those channels, as its `broadcastAs()` (its class's name) with its `broadcastWith()` (its own
  // properties); one that doesn't is nothing to broadcast.
  async broadcastEvent(event: object): Promise<void> {
    if(!isBroadcastable(event))
      return;

    const data = event.broadcastWith?.() ?? Object.fromEntries(Object.entries(event).filter(([, value]) => typeof value != "function"));

    await this.queue([...event.broadcastOn()], event.broadcastAs?.() ?? event.constructor.name, data);
  }
}
