// What TypeScript makes of broadcasting (H38): a connection's settings are a union by its driver, an event says where it goes with
// `broadcastOn()`, and a channel's authoriser takes the user and what the name's `{braces}` caught. Checked by
// `tsc -p packages/broadcasting/tests`, never run.
import { Broadcast } from "@coven-js/broadcasting";
import type { Broadcastable, BroadcastConnectionConfig } from "@coven-js/broadcasting";

class InvoicePaid implements Broadcastable {
  readonly id = 4;

  broadcastOn() {
    return [`private-user.${this.id}`];
  }

  broadcastAs() {
    return "invoice.paid";
  }
}

// @ts-expect-error: an event that's broadcast must say where it goes.
const nowhere: Broadcastable = { broadcastAs: () => "x" };

export async function broadcasting() {
  Broadcast.channel("user.{id}", (user: { id: number }, id: string) => user.id == Number(id));
  // @ts-expect-error: an authoriser answers with a boolean, not a string.
  Broadcast.channel("user.{id}", () => "yes");

  await Broadcast.event(new InvoicePaid().broadcastOn(), "invoice.paid", { id: 4 });
  // @ts-expect-error: the channels are a list, not one name.
  await Broadcast.event("private-user.4", "invoice.paid", {});

  const fake = Broadcast.fake();
  fake.assertBroadcast("invoice.paid");

  const websockets: BroadcastConnectionConfig = { driver: "websockets", key: "ledger", secret: null, host: "127.0.0.1", port: 7778, publishUrl: null, path: "/ws", activityTimeout: 30, maxPayload: 65536, allowedOrigins: [] };
  // @ts-expect-error: a log connection has no port.
  const log: BroadcastConnectionConfig = { driver: "log", port: 1 };

  return [nowhere, websockets, log];
}
