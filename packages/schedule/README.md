# @hex-js/schedule

Task scheduling, as Laravel's `Schedule`. Apps install [`@hex-js/hex`](../hex/README.md), which includes this
package.

```ts
// routes/console.ts
export default function(schedule: Schedule) {
  schedule.command("invoices:remind").dailyAt("08:00").weekdays().withoutOverlapping();
  schedule.job(new PruneInvitations()).hourly();
  schedule.call(() => tidy()).name("tidy").everyFiveMinutes().between("6:00", "22:00");
}
```

- Tasks are console commands, jobs (pushed to the queue) or functions, due by a cron expression built by `daily()`, `hourlyAt()`,
  `weeklyOn()`, `at()`, `weekdays()` and the rest — or `cron("*/5 * * * *")` — narrowed by times of day, environments and conditions.
- `hex schedule:run` runs what's due this minute (a cron entry calls it every minute); `hex schedule:work` does it itself each
  minute, as a process of its own; `hex schedule:list` shows what's scheduled and when it's next due.
- A task that fails doesn't stop the others; `withoutOverlapping()` keeps one from starting while it's running.

See [Scheduling](../hex/README.md#scheduling) for more.
