# @coven-js/events

Events, as Laravel's `illuminate/events`. Apps install [`@coven-js/coven`](../coven/README.md), which includes this
package.

```ts
await Event.dispatch(new InvitationAccepted(organisation.id, inviter.id, user.id, "accountant"));

// app/Providers/AppEventServiceProvider.ts
export default class AppEventServiceProvider extends EventServiceProvider {
  override listen(): ListenMap {
    return [[InvitationAccepted, [NotifyInviter]]];
  }
}
```

- A listener is a function, a class with a `handle(event)`, or a `QueuedListener` — a job, kept in the queue with the event's data for a worker.
- Listeners run in order, each awaited; one that returns `false` stops the rest; an error reaches whoever dispatched.
- `Event.fake()` keeps what's dispatched, and asserts on it: `assertDispatched(InvitationAccepted, (event) => …)`.

See [Events](../coven/README.md#events) for more.
