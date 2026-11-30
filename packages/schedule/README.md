# @coven-js/schedule

Task scheduling, as Laravel's `Schedule`. Apps install [`@coven-js/coven`](../coven/README.md), which includes this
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
- `coven schedule:run` runs what's due this minute (a cron entry calls it every minute); `coven schedule:work` does it itself each
  minute, as a process of its own; `coven schedule:list` shows what's scheduled and when it's next due.
- A task that fails doesn't stop the others; `withoutOverlapping()` keeps one from starting while it's running.

See [Scheduling](../coven/README.md#scheduling) for more.
