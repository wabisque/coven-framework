// What TypeScript makes of events (H31): a listener is given the event it's for; a queued listener's handleEvent() is given the event's
// data, its properties without its methods. Checked by `tsc -p packages/events/tests`, never run.
import { Event, EventServiceProvider, QueuedListener } from "@coven-js/events";
import type { EventData, ListenMap } from "@coven-js/events";

class InvitationAccepted {
  readonly inviter: number;
  readonly user: number;

  constructor(inviter: number, user: number) {
    this.inviter = inviter;
    this.user = user;
  }

  describe() {
    return `${this.user} accepted ${this.inviter}'s`;
  }
}

class NotifyInviter extends QueuedListener<InvitationAccepted> {
  handleEvent(event: EventData<InvitationAccepted>) {
    const inviter: number = event.inviter;

    // @ts-expect-error: the data has an event's properties, not its methods.
    event.describe();
    // @ts-expect-error: and it's read-only.
    event.user = 1;

    return inviter;
  }
}

class Welcome {
  handle(event: InvitationAccepted) {
    return event.describe();
  }
}

export class AppEvents extends EventServiceProvider {
  override listen(): ListenMap {
    return [[InvitationAccepted, [NotifyInviter, Welcome, (event: InvitationAccepted) => event.user]]];
  }
}

export async function events() {
  await Event.dispatch(new InvitationAccepted(1, 2));
  Event.listen(InvitationAccepted, (event) => event.inviter);
  // @ts-expect-error: a listener is given the event it's for, which has no such property.
  Event.listen(InvitationAccepted, (event) => event.nobody);

  const fake = Event.fake();
  fake.assertDispatched(InvitationAccepted, (event) => event.user == 2);
  // @ts-expect-error: the check is given an InvitationAccepted, which has no such property.
  fake.assertDispatched(InvitationAccepted, (event) => event.nobody);
}
