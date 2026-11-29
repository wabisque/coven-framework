export { default as Dispatcher } from "#events/Dispatcher";
export { default as Event } from "#events/Event";
export { default as EventFake } from "#events/EventFake";
export { default as EventServiceProvider } from "#events/EventServiceProvider";
export { default as QueuedListener } from "#events/QueuedListener";

// An event's class: any class, abstract ones too — an event is a plain object of its own kind, carrying what happened.
export type EventClass<TEvent extends object = object> = abstract new (...args: never[]) => TEvent;

// What a queued listener is given of an event: its data, the properties it has, not its methods — a worker makes the listener
// again from JSON (a queued listener is a job, H28), and an event's class isn't there to make it from.
export type EventData<TEvent extends object> = { readonly [TKey in keyof TEvent as TEvent[TKey] extends (...args: never[]) => unknown ? never : TKey]: TEvent[TKey] };

// A listener (H31): a function given the event; a class with a `handle(event)`, made and called for each event; or a queued listener, a
// class that extends QueuedListener, which is pushed to the queue with the event's data for a worker to handle. One that gives back
// `false` stops the event going to the listeners after it.
export type Listener<TEvent extends object = object> =
  | ((event: TEvent) => unknown)
  | (new () => { handle(event: TEvent): unknown })
  | (new () => import("#events/QueuedListener").default<TEvent>);

// What an app's EventServiceProvider says: each event's class, and its listeners in the order they're called.
export type ListenMap = readonly (readonly [EventClass, readonly Listener<never>[]])[];
