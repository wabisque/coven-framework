// Events (H31): dispatching to listeners — functions, classes with a handle(), in their order, awaited, an event going to its parents'
// listeners too, false stopping the rest, an error stopping them and reaching the dispatcher's caller; queued listeners, jobs given the
// event's data; the app's listen map; Event.fake() and its assertions.
import { AssertionError } from "node:assert";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Dispatcher, Event, EventServiceProvider, QueuedListener } = await import("@coven-js/events");
const { QueueManager, QueueServiceProvider, Worker, registerJobs } = await import("@coven-js/queue");

const seen = [];

class Registered {
  constructor(user, at) {
    this.user = user;
    this.at = at;
  }

  describe() {
    return `registered ${this.user}`;
  }
}

class Invited extends Registered {}
class Unrelated {}

class Welcome {
  handle(event) {
    seen.push(`welcome ${event.user}`);
  }
}

class NotifyAdmin extends QueuedListener {
  handleEvent(event) {
    seen.push(`admin ${event.user} ${event.at instanceof Date ? event.at.toISOString() : event.at} ${typeof event.describe}`);
  }
}

class Failing extends QueuedListener {
  handleEvent() {
    throw new Error("could not notify");
  }
}

const config = { queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: [] } };
const make = (providers = [EventServiceProvider]) => {
  const app = new Application({ providers: [QueueServiceProvider, ...providers], config });

  registerJobs(app, [NotifyAdmin, Failing]);

  return app;
};
const app = make();
const dispatcher = app.make(Dispatcher);
const throws = async run => {
  try {
    await run();

    return null;
  } catch(error) {
    return error.message;
  }
};

// ---------- Listeners ----------
dispatcher.listen(Registered, event => seen.push(`first ${event.user}`));
dispatcher.listen(Registered, Welcome);
dispatcher.listen(Registered, async event => {
  await new Promise(resolve => setTimeout(resolve, 20));
  seen.push(`slow ${event.user}`);
});
dispatcher.listen(Registered, event => seen.push(`last ${event.user}`));
await dispatcher.dispatch(new Registered("Ama", new Date()));
check("an event goes to its listeners in the order given, each awaited: a function, a class with a handle(), an async function", seen.join() == "first Ama,welcome Ama,slow Ama,last Ama", seen.join());

seen.length = 0;
await dispatcher.dispatch(new Invited("Kofi", null));
check("…an event goes to the listeners of the classes it extends, as an instance of them", seen.join() == "first Kofi,welcome Kofi,slow Kofi,last Kofi");
seen.length = 0;
await dispatcher.dispatch(new Unrelated());
check("…and to no others", seen.length == 0 && dispatcher.hasListeners(Registered) && dispatcher.hasListeners(Invited) && !dispatcher.hasListeners(Unrelated));

// Stopping, failing.
{
  const other = make();
  const stopping = other.make(Dispatcher);

  seen.length = 0;
  stopping.listen(Registered, () => { seen.push("one"); return false; });
  stopping.listen(Registered, () => seen.push("two"));
  await stopping.dispatch(new Registered("x", null));
  check("a listener that gives back false stops the rest", seen.join() == "one");

  const failing = make().make(Dispatcher);

  seen.length = 0;
  failing.listen(Registered, () => { throw new Error("listener broke"); });
  failing.listen(Registered, () => seen.push("after"));
  check("one that throws stops the rest, and its error is the dispatcher's caller's", await throws(() => failing.dispatch(new Registered("x", null))) == "listener broke" && seen.length == 0);
}

dispatcher.forget(Registered);
seen.length = 0;
await dispatcher.dispatch(new Registered("Ama", null));
check("forget(): an event's listeners given up", seen.length == 0 && !dispatcher.hasListeners(Registered));

// ---------- Queued listeners ----------
{
  const queued = make();
  const coven = queued.make(Dispatcher);
  const queue = queued.make(QueueManager);
  const arrays = queue.connection();

  coven.listen(Registered, NotifyAdmin);
  coven.listen(Registered, Welcome);
  seen.length = 0;
  await coven.dispatch(new Registered("Esi", new Date("2026-11-29T08:00:00.000Z")));
  check("a queued listener is pushed to the queue, and doesn't run now; the listeners round it do", arrays.jobs.length == 1 && seen.join() == "welcome Esi" && JSON.parse(arrays.jobs[0].payload).job == "NotifyAdmin", seen.join());

  const payload = JSON.parse(arrays.jobs[0].payload);
  check("…kept with the event's name and its data — its properties, a Date as itself — and not its methods", payload.data.eventName == "Registered" && payload.data.event.user == "Esi" && payload.data.event.at.$date == "2026-11-29T08:00:00.000Z" && !("describe" in payload.data.event), JSON.stringify(payload.data));

  seen.length = 0;
  await new Worker(queued).run({ stopWhenEmpty: true, sleep: 0.01 });
  check("a worker calls handleEvent() with the event's data, the Date a Date again", seen.join() == "admin Esi 2026-11-29T08:00:00.000Z undefined", seen.join());

  class Holding {
    constructor() {
      this.thing = new Map();
    }
  }

  coven.listen(Holding, NotifyAdmin);
  check("an event that can't be JSON is refused when it's dispatched, naming where", (await throws(() => coven.dispatch(new Holding()))).includes("NotifyAdmin.event.thing is a Map"));

  coven.listen(Unrelated, Failing);
  await coven.dispatch(new Unrelated());
  await new Worker(queued).run({ stopWhenEmpty: true, sleep: 0.01 });
  check("a queued listener that throws fails as a job does: kept with the failed jobs", (await queue.failed().all()).length == 1 && (await queue.failed().all())[0].exception.includes("could not notify"));
}

// ---------- The app's map ----------
{
  class AppEvents extends EventServiceProvider {
    listen() {
      return [[Registered, [Welcome, event => seen.push(`mapped ${event.user}`)]], [Unrelated, [NotifyAdmin]]];
    }
  }

  const mapped = make([AppEvents]);

  await mapped.boot();
  seen.length = 0;
  await mapped.make(Dispatcher).dispatch(new Registered("Yaw", null));
  check("EventServiceProvider's listen(): each event's listeners, in order, there once the app has booted", seen.join() == "welcome Yaw,mapped Yaw", seen.join());
  check("…the Event facade dispatches through it", mapped.make(Dispatcher).hasListeners(Unrelated) && (await Event.dispatch(new Registered("Via facade", null)), seen.at(-1) == "mapped Via facade"));
}

// ---------- Event.fake() ----------
{
  const faking = make();

  await faking.make(Dispatcher).listen(Registered, () => seen.push("must not run"));
  seen.length = 0;
  const fake = Event.fake();

  check("Event.fake(): nothing dispatched yet", !throwsAssertion(() => fake.assertNothingDispatched()));
  await Event.dispatch(new Registered("Ama", null));
  await Event.dispatch(new Invited("Kofi", null));
  check("…events kept and no listener run", fake.events.length == 2 && seen.length == 0);
  check("…assertDispatched(), with a check (a subclass counts as its parent); assertDispatchedTimes(); assertNotDispatched()", !throwsAssertion(() => fake.assertDispatched(Registered, event => event.user == "Kofi")) && !throwsAssertion(() => fake.assertDispatchedTimes(Registered, 2)) && !throwsAssertion(() => fake.assertDispatchedTimes(Invited, 1)) && !throwsAssertion(() => fake.assertNotDispatched(Unrelated)));
  fake.restore();
  seen.length = 0;
  await Event.dispatch(new Registered("After", null));
  check("restore() puts the app's dispatcher back, its listeners as they were", seen.join() == "must not run" && faking.make(Dispatcher) !== fake);
  check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertDispatched(Unrelated)) && throwsAssertion(() => fake.assertDispatched(Registered, event => event.user == "Esi")) && throwsAssertion(() => fake.assertDispatchedTimes(Registered, 1)) && throwsAssertion(() => fake.assertNotDispatched(Invited)) && throwsAssertion(() => fake.assertNothingDispatched()));
}

function throwsAssertion(run) {
  try {
    run();

    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}
