import { Command, CommandError } from "@coven-js/console";
import { Config } from "@coven-js/config";
import BroadcastManager from "#broadcasting/BroadcastManager";
import BroadcastServer from "#broadcasting/BroadcastServer";
import { secretOf } from "#internal/broadcasting";

// `websockets:start` (H38), as Laravel's `reverb:start`: the WebSocket server, a process of its own — beside the API server, the queue worker and the
// scheduler — that browsers connect to and the app publishes to. It stops after closing its connections on SIGINT and SIGTERM, and a deploy that
// replaces it is a restart: browsers reconnect by themselves.
export default class StartWebSocketServerCommand extends Command.signature(`websockets:start
  {--host= : The address to listen on, the configuration's unless named}
  {--port= : The port to listen on, the configuration's unless named}`) {
  override readonly description = "Start the WebSocket server";

  async handle() {
    const manager = this.app.make(BroadcastManager);
    let settings;

    try {
      settings = manager.websockets();
    } catch(error) {
      throw new CommandError(error instanceof Error ? error.message : String(error));
    }

    const host = this.option("host");
    const port = this.option("port");
    const server = new BroadcastServer({
      key: settings.key,
      secret: secretOf(settings, this.app.make(Config).get("app.key")),
      host: typeof host == "string" && host ? host : settings.host,
      port: typeof port == "string" && port ? Number(port) : settings.port,
      path: settings.path,
      activityTimeout: settings.activityTimeout,
      maxPayload: settings.maxPayload,
      allowedOrigins: settings.allowedOrigins,
      output: (line) => this.line(line),
    });
    const listening = await server.start();
    let stopped!: () => void;
    const done = new Promise<void>((resolve) => {
      stopped = resolve;
    });
    const stop = () => void server.stop().then(stopped);

    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    this.info(`WebSocket server listening on ws://${typeof host == "string" && host ? host : settings.host}:${listening}${settings.path}. Press Ctrl+C to stop.`);

    try {
      await done;
    } finally {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
    }

    this.info("The WebSocket server has stopped.");

    return 0;
  }
}
