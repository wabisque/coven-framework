import type { Application } from "@coven-js/foundation";
import { LogManager } from "@coven-js/log";
import type { Broadcaster } from "#broadcasting";

// Writes what's broadcast to the log instead of sending it (the "log" connection, H38), as Laravel's: for a development without the server.
export default class LogBroadcaster implements Broadcaster {
  private readonly app: Application;

  constructor(app: Application) {
    this.app = app;
  }

  async broadcast(channels: readonly string[], event: string, data: unknown, socketId: string | null): Promise<void> {
    if(this.app.has(LogManager))
      this.app.make(LogManager).channel().info(`Broadcasting ${event} to ${channels.join(", ")}`, { data, socket: socketId });
  }
}
