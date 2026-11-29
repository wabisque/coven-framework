import { Config } from "@hex-js/config";
import { registerCommands } from "@hex-js/console";
import { Dispatcher } from "@hex-js/events";
import type { EventClass } from "@hex-js/events";
import { ServiceProvider } from "@hex-js/foundation";
import { registerJobs } from "@hex-js/queue";
import StartWebSocketServerCommand from "#commands/StartWebSocketServerCommand";
import BroadcastEvent from "#broadcasting/BroadcastEvent";
import BroadcastManager from "#broadcasting/BroadcastManager";
import { broadcastingConfigOf, setBroadcastApplication } from "#internal/broadcasting";
import { loadChannels } from "#utilities/broadcasting";

// An app's broadcasting (H38): the BroadcastManager, from `config("broadcasting")` (nothing's broadcast, `null`, unless it says); the Broadcast facade; the
// job a queued broadcast is; `websockets:start`; and, once the app has booted, `routes/channels.ts` read, and every event that says where it goes
// (`broadcastOn()`) pushed to those channels — when it's dispatched, through the queue.
export default class BroadcastServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(BroadcastManager, () => new BroadcastManager(app, broadcastingConfigOf(app.make(Config).get("broadcasting"))));
    setBroadcastApplication(app);
    registerJobs(app, [BroadcastEvent]);
    registerCommands(app, [StartWebSocketServerCommand]);
  }

  override async boot() {
    const app = this.app;

    if(app.has(Dispatcher))
      app.make(Dispatcher).listen(Object as unknown as EventClass, (event: object) => app.make(BroadcastManager).broadcastEvent(event));

    await loadChannels(app);
  }
}
