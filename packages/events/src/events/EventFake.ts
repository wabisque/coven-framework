import { AssertionError } from "node:assert";
import type { Application } from "@coven-js/foundation";
import type { EventClass } from "#events";
import Dispatcher from "#events/Dispatcher";

// What Event.fake() puts in the app's Dispatcher's place (H31), as Laravel's: the events dispatched are kept and no listener runs, and the
// assertions say what was — each a node:assert AssertionError when it wasn't.
export default class EventFake extends Dispatcher {
  readonly events: object[] = [];
  private readonly original: Dispatcher;

  constructor(app: Application, original: Dispatcher) {
    super(app);

    this.original = original;
  }

  // Puts the app's own dispatcher back, its listeners as they were: an app that outlives a test isn't left faking.
  restore(): void {
    this.app.instance(Dispatcher, this.original);
  }

  override async dispatch(event: object): Promise<void> {
    this.events.push(event);
  }

  // The events of a class dispatched, and that the check holds of, if one's given.
  dispatched<TEvent extends object>(type: EventClass<TEvent>, check: (event: TEvent) => boolean = () => true): TEvent[] {
    return this.events.flatMap((event) => event instanceof type && check(event) ? [event] : []);
  }

  assertDispatched<TEvent extends object>(type: EventClass<TEvent>, check?: (event: TEvent) => boolean): this {
    if(!this.dispatched(type, check).length)
      throw new AssertionError({ message: `Expected ${type.name} to be dispatched${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  assertDispatchedTimes<TEvent extends object>(type: EventClass<TEvent>, times: number): this {
    const count = this.dispatched(type).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${type.name} to be dispatched ${times} times; it was ${count}.` });

    return this;
  }

  assertNotDispatched<TEvent extends object>(type: EventClass<TEvent>, check?: (event: TEvent) => boolean): this {
    if(this.dispatched(type, check).length)
      throw new AssertionError({ message: `Expected ${type.name} not to be dispatched${check ? " as checked" : ""}; it was.` });

    return this;
  }

  assertNothingDispatched(): this {
    if(this.events.length)
      throw new AssertionError({ message: `Expected nothing to be dispatched; ${this.events.length} events were.` });

    return this;
  }
}
