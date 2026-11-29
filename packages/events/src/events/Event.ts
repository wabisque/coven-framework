import type { EventClass, Listener } from "#events";
import Dispatcher from "#events/Dispatcher";
import EventFake from "#events/EventFake";
import { eventApplication } from "#internal/events";

// The Event facade (H31), as Laravel's: the dispatcher of the app that last registered EventServiceProvider —
// `await Event.dispatch(new InvitationAccepted(7, 9))`, `Event.listen(InvitationAccepted, listener)` — and `Event.fake()`, for a test.
export default class Event {
  static dispatch(event: object): Promise<void> {
    return eventApplication().make(Dispatcher).dispatch(event);
  }

  static listen<TEvent extends object>(type: EventClass<TEvent>, listener: Listener<TEvent>): Dispatcher {
    return eventApplication().make(Dispatcher).listen(type, listener);
  }

  static hasListeners(type: EventClass): boolean {
    return eventApplication().make(Dispatcher).hasListeners(type);
  }

  static forget(type: EventClass): Dispatcher {
    return eventApplication().make(Dispatcher).forget(type);
  }

  // Keeps the events the app dispatches from now on instead of calling their listeners, and gives what keeps them, to assert on; its
  // restore() puts the app's dispatcher back.
  static fake(): EventFake {
    const app = eventApplication();
    const fake = new EventFake(app, app.make(Dispatcher));

    app.instance(Dispatcher, fake);

    return fake;
  }
}
