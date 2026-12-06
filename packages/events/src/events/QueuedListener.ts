import { Job } from "@coven-js/queue";
import type { EventData } from "#events";

// A listener that's a job (H31): when its event is dispatched, it's pushed to the queue, kept with the event's data — its properties, as
// JSON, so keep ids and plain values in an event, not models — and a worker calls its `handleEvent()` with that data, as it
// would any job, with its tries and its backoff. It's found by the worker where jobs are (`app/Jobs`, or wherever the configuration's
// `queue.paths` say), and takes no arguments to make.
//
//   export default class NotifyInviter extends QueuedListener<InvitationAccepted> {
//     async handleEvent({ inviter, user }: EventData<InvitationAccepted>) { … }
//   }
export default abstract class QueuedListener<TEvent extends object = object> extends Job {
  // What the event was called, and its data; set when it's dispatched.
  eventName = "";
  event: EventData<TEvent> | null = null;

  // Handles an event, given its data.
  abstract handleEvent(event: EventData<TEvent>): unknown;

  handle(): unknown {
    if(this.event === null)
      throw new Error(`${this.constructor.name} was queued with no event: dispatch the event it listens for.`);

    return this.handleEvent(this.event);
  }
}
