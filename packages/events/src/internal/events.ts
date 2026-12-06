import type { Application } from "@coven-js/foundation";

let facadeApp: Application | null = null;

// The app the Event facade dispatches through: the one that last registered EventServiceProvider.
export function setEventApplication(app: Application) {
  facadeApp = app;
}

export function eventApplication() {
  if(!facadeApp)
    throw new Error("Event has no app to dispatch through: register EventServiceProvider with the app first.");

  return facadeApp;
}

// An event's data as a queued listener is given it: its own properties, the plain values and the ones the queue keeps as themselves
// (a Date, a bigint) — a property that's a function isn't data. What the queue can't keep as JSON is refused when it's pushed.
export function snapshot(event: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(event).filter(([, value]) => typeof value != "function"));
}
