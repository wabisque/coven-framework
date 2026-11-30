import { AssertionError } from "node:assert";
import type { Application } from "@coven-js/foundation";
import type { Broadcasted } from "#broadcasting";
import BroadcastManager from "#broadcasting/BroadcastManager";

// What Broadcast.fake() puts in the app's BroadcastManager's place (H38), as Laravel's fake: what's broadcast — now or queued — is kept and sent nowhere, the channels
// authorised before still are, and the assertions say what was — each a node:assert AssertionError when it wasn't.
export default class BroadcastFake extends BroadcastManager {
  readonly broadcasts: Broadcasted[] = [];
  private readonly original: BroadcastManager;

  constructor(app: Application, original: BroadcastManager) {
    super(app, original.config);

    this.original = original;
    this.authorisers.push(...(original as unknown as { authorisers: BroadcastManager["authorisers"] }).authorisers);
  }

  override async broadcast(channels: readonly string[], event: string, data: unknown, socketId: string | null = null): Promise<void> {
    this.broadcasts.push({ channels, event, data, socketId });
  }

  override queue(channels: readonly string[], event: string, data: unknown, socketId: string | null = null): Promise<void> {
    return this.broadcast(channels, event, data, socketId);
  }

  // Puts the app's own manager back.
  restore(): void {
    this.app.instance(BroadcastManager, this.original);
  }

  // What was broadcast under an event's name, and that the check holds of, if one's given.
  sent(event: string, check: (broadcast: Broadcasted) => boolean = () => true): Broadcasted[] {
    return this.broadcasts.filter((each) => each.event == event && check(each));
  }

  assertBroadcast(event: string, check?: (broadcast: Broadcasted) => boolean): this {
    if(!this.sent(event, check).length)
      throw new AssertionError({ message: `Expected ${event} to be broadcast${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  // That something was broadcast on a channel, of an event if one's named.
  assertBroadcastOn(channel: string, event?: string): this {
    if(!this.broadcasts.some((each) => each.channels.includes(channel) && (event === undefined || each.event == event)))
      throw new AssertionError({ message: `Expected ${event ?? "something"} to be broadcast on ${channel}; it wasn't.` });

    return this;
  }

  assertBroadcastTimes(event: string, times: number): this {
    const count = this.sent(event).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${event} to be broadcast ${times} times; it was ${count}.` });

    return this;
  }

  assertNotBroadcast(event: string, check?: (broadcast: Broadcasted) => boolean): this {
    if(this.sent(event, check).length)
      throw new AssertionError({ message: `Expected ${event} not to be broadcast${check ? " as checked" : ""}; it was.` });

    return this;
  }

  assertNothingBroadcast(): this {
    if(this.broadcasts.length)
      throw new AssertionError({ message: `Expected nothing to be broadcast; ${this.broadcasts.length} were.` });

    return this;
  }
}
