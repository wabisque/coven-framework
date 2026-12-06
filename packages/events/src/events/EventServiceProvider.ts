import { ServiceProvider } from "@coven-js/foundation";
import type { Listener, ListenMap } from "#events";
import Dispatcher from "#events/Dispatcher";
import { setEventApplication } from "#internal/events";

// An app's events (H31): the Dispatcher, one for the app, its listeners given where this is extended, as Laravel's app provider's `$listen`
//
//   export default class AppEventServiceProvider extends EventServiceProvider {
//     override listen(): ListenMap {
//       return [[InvitationAccepted, [NotifyInviter]], [MemberRemoved, [NotifyRemovedMember, writeToAuditLog]]];
//     }
//   }
//
// — registered when the app boots, so the whole map is there before anything's dispatched; and the Event facade pointed at the app.
export default class EventServiceProvider extends ServiceProvider {
  // Each event, and what listens to it, in order; none unless an app says.
  listen(): ListenMap {
    return [];
  }

  override register() {
    const app = this.app;

    app.singleton(Dispatcher, () => new Dispatcher(app));
    setEventApplication(app);
  }

  override boot() {
    const dispatcher = this.app.make(Dispatcher);

    for(const [type, listeners] of this.listen())
      for(const listener of listeners)
        dispatcher.listen(type, listener as Listener);
  }
}
