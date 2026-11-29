# @hex-js/queue

Queues, as Laravel's `illuminate/queue`. Apps install [`@hex-js/hex`](../hex/README.md), which includes this
package.

```ts
// app/Jobs/SendReminder.ts
export default class SendReminder extends Job {
  readonly invoice: number;

  constructor(invoice: number) {
    super();
    this.invoice = invoice;
    this.tries = 3;
  }

  async handle() { /* … */ }
}

await SendReminder.dispatch(12);
await Queue.push(new SendReminder(12).onQueue("mail").delay(60));
await Mail.to(user).queue(new ResetPasswordMail(url));
```

- A job's own properties are kept as JSON and a worker makes it again from them: keep ids and plain values, not models.
- Connections: `sync` (runs as pushed), `database` (a `jobs` table, run by `queue:work`), `array` (for tests).
- A worker, `hex queue:work`: tries, backoff, a timeout, failed jobs kept (`queue:failed`, `queue:retry`), and a stop that waits
  for the job it's on.
- `Queue.fake()` keeps what's pushed, and asserts on it: `assertPushed(SendReminder, (job) => …)`.

See [Queues](../hex/README.md#queues) for more.
