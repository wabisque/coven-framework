import type { Job } from "@coven-js/queue";
import { QueueManager } from "@coven-js/queue";
import type { Application } from "@coven-js/foundation";
import type { EventClass, Listener } from "#events";
import QueuedListener from "#events/QueuedListener";
import { snapshot } from "#internal/events";

// What events are dispatched through (H31), as Laravel's: `listen(InvoicePaid, SendReceipt)` says what an event's for, and
// `dispatch(new InvoicePaid(12))` calls each listener of it, in the order they were given, one after another, and waits for each.
// An event goes to the listeners of its class and of the classes it extends. A listener is a function, a class with a `handle(event)`,
// or a queued listener — a job, pushed to the queue with the event's data, which a worker handles later. An error a listener throws is
// the dispatcher's caller's, and the listeners after it don't run; one that gives back `false` stops the rest.
export default class Dispatcher {
  protected readonly app: Application;
  private readonly listeners: { type: EventClass; listener: Listener<never> }[] = [];

  constructor(app: Application) {
    this.app = app;
  }

  listen<TEvent extends object>(type: EventClass<TEvent>, listener: Listener<TEvent>): this {
    this.listeners.push({ type, listener: listener as Listener<never> });

    return this;
  }

  // Whether an event of that class would go to any listener.
  hasListeners(type: EventClass): boolean {
    return this.listeners.some((each) => each.type === type || type.prototype instanceof each.type);
  }

  // Forgets an event class's listeners (those it was given for itself, not its parents').
  forget(type: EventClass): this {
    for(let index = this.listeners.length - 1; index >= 0; index--)
      if(this.listeners[index]?.type === type)
        this.listeners.splice(index, 1);

    return this;
  }

  async dispatch(event: object): Promise<void> {
    for(const { type, listener } of [...this.listeners]) {
      if(!(event instanceof type))
        continue;

      if(await this.call(listener, event) === false)
        return;
    }
  }

  private async call(listener: Listener<never>, event: object): Promise<unknown> {
    if(typeof listener != "function")
      return undefined;

    if(listener.prototype instanceof QueuedListener) {
      const queued: QueuedListener<object> = Reflect.construct(listener, []);

      queued.eventName = event.constructor.name;
      queued.event = snapshot(event);

      await this.app.make(QueueManager).push(queued as Job);

      return undefined;
    }

    if(typeof listener.prototype?.handle == "function") {
      const handler: { handle(event: object): unknown } = Reflect.construct(listener, []);

      return handler.handle(event);
    }

    return Reflect.apply(listener, undefined, [event]);
  }
}
