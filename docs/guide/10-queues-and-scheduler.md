# Queues and the scheduler

Two ways of doing work **outside the request**:

- a **queue** is for work someone *asked for* that shouldn't make them wait: send this email, build this report.
- the **scheduler** is for work that happens *by the clock*: every night, every Monday, on the first of January.

## Queues

### A job

```sh
node coven make:job SendWelcome
```

makes `app/Jobs/SendWelcome.ts` (the worker finds jobs in `app/Jobs`); fill it in:

```ts
import { Job, Mail } from "@coven-js/coven";
import WelcomeMail from "#app/Mail/WelcomeMail";
import Student from "#app/Models/Student";

export default class SendWelcome extends Job {
  readonly student: number;                 // an id, not the model: see below

  constructor(student: number) {
    super();
    this.student = student;
    this.tries = 3;                         // may run 3 times in all
    this.backoff = [30, 120];               // wait 30 seconds, then 120, between tries
  }

  async handle() {
    const student = await Student.findOrFail(this.student);    // find what it needs now

    if(student.email)
      await Mail.to(student.email).send(new WelcomeMail(student.first_name));
  }

  failed(error: Error) {
    // optional: after the last try. Tell someone; undo what it began.
  }
}
```

Put it on the queue:

```ts
await SendWelcome.dispatch(student.id);                              // the constructor's arguments
await Queue.push(new SendWelcome(student.id).onQueue("mail").delay(60));   // a named queue, in a minute
```

**A job keeps its properties as JSON**, and a worker makes it again from them *without running the constructor*. So:

- keep **ids and plain values**, and find the rest in `handle()` (as above). A model, a `Map` or a function is refused at once, with a message naming the property.
- a job that runs a minute later sees the database as it is *then*. That's usually what you want.

> **Mistake:** relying on the constructor to run again. When the worker rebuilds a job it assigns the saved properties and skips the constructor, so keep the constructor to assigning arguments.

A job that **throws** has failed: it's tried again after its `backoff`, and after its last try it's kept in `failed_jobs`, with the error's stack, and its `failed()` is called.

### Choose where jobs go: `QUEUE_CONNECTION`

| value | |
|---|---|
| `sync` (the starter's default) | runs the job **right there, in the request**. Nothing to set up; the person waits, and a failure reaches them |
| `database` | puts it in the `jobs` table for a **worker** to run: the one for production |

```sh
node coven make:queue-table     # jobs and failed_jobs (the starter has these already)
node coven migrate
```

Then run a worker, a process of its own, **kept running beside the server**:

```sh
node coven queue:work                          # until you stop it (Ctrl-C finishes the job it's on)
node coven queue:work --queue=high,default     # the first queue first
node coven queue:work --stop-when-empty        # for a cron job
```

`npm run dev:all` in a starter runs the server, a worker and the scheduler together, for development.

I ran the above with two jobs pushed: one for a student who exists (it sent the mail and finished) and one for an id that doesn't. The worker printed what happened:

```
Failed:     SendWelcome (attempt 1 of 3); trying again in 30 seconds.
Stopped after 2 runs of jobs; 0 failed for good.
```

> **Mistake:** changing a job's code and not restarting the worker. A worker keeps the code it started with. After a deploy run `node coven queue:restart`: each worker stops after its current job, and your process supervisor starts it again on the new code ([Deploying](14-deployment.md)).

### The failed ones

```sh
node coven queue:failed             # list them: id, job, when, the error
node coven queue:retry 5            # push one back (or `all`)
node coven queue:forget 5           # delete one
node coven queue:flush              # delete them all
```

### Test it

```ts
import { Queue } from "@coven-js/coven";

const queue = Queue.fake();                       // nothing is pushed for real
await SendWelcome.dispatch(12);
queue.assertPushed(SendWelcome, (job) => job.student == 12);
queue.assertPushedTimes(SendWelcome, 1);
queue.assertNothingPushed();
```

To test what a job *does*, make it and call `handle()` yourself: `await new SendWelcome(student.id).handle();`.

## The scheduler

Everything that happens by the clock is in **one file**, `routes/console.ts`:

```ts
import type { Schedule } from "@coven-js/coven";

export default function(schedule: Schedule) {
  schedule.command("auth:clear-resets").everyFifteenMinutes().onOneServer();
  schedule.command("students:graduate 6").yearly().timezone("Africa/Accra");   // a command, as you'd type it
  schedule.job(new SendWelcome(1)).dailyAt("07:30");                          // pushed to the queue
  schedule.call(() => tidy()).name("tidy").hourly().withoutOverlapping();     // a function
}
```

### Write a command to schedule

```sh
node coven make:command GraduateStudents
```

```ts
import { Command } from "@coven-js/coven";
import Student from "#app/Models/Student";

export default class GraduateStudents extends Command.signature(`students:graduate
  {grade : The grade that has finished}
  {--dry-run : Say how many, and change nothing}`) {
  override readonly description = "Mark every active student of a grade as graduated";

  async handle() {
    const grade = Number(this.argument("grade"));
    const query = Student.where("grade", grade).where("status", "active");

    if(this.option("dry-run")) {
      this.info(`${await query.count()} would graduate.`);

      return 0;
    }

    this.info(`${await query.update({ status: "graduated" })} graduated.`);

    return 0;
  }
}
```

```sh
node coven students:graduate 6 --dry-run     # 0 would graduate.
```

The signature: `{name}` is an argument, `{--flag}` is an option, and after the colon is the help text. The **class name** and the **command's name** are separate (`GraduateStudents` is run as `students:graduate`). Return `0` for success; anything else is a failure, which matters to a cron job.

### When

`everyMinute()`, `everyFiveMinutes()`, `hourly()`, `daily()`, `dailyAt("08:00")`, `weekly()`, `weeklyOn("friday", "8:15")`, `monthly()`, `yearly()`, or `cron("*/10 8-17 * * mon-fri")`. Narrow it down: `.weekdays()`, `.mondays()`, `.between("8:00", "17:00")`, `.environments("production")`, `.when(() => …)`.

Times are in `APP_TIMEZONE` (UTC unless set: set it to your school's, `Africa/Accra`) or the task's own `.timezone("…")`.

`node coven schedule:list` shows the table and each task's next time:

```
| */15 * * * * | auth:clear-resets   | 2026-12-08 18:30 UTC          | one server |
| 0 0 1 1 *    | students:graduate 6 | 2027-01-01 00:00 Africa/Accra |            |
```

### Making it run

The schedule is a list; **something must look at it every minute**:

```sh
* * * * * cd /srv/school-api && node coven schedule:run >> /dev/null 2>&1      # a cron entry, or
node coven schedule:work                                                      # one process that does it itself
```

Without one of those, nothing is ever run, and no error says so.

> **Mistake:** adding a task and testing it by waiting. Run `node coven schedule:run --at=2027-01-01T00:00:00Z` to run what *would* be due at that moment.

Useful on a task: `.withoutOverlapping()` (skip it if the last run hasn't finished; needs the `database` cache), `.onOneServer()` (when several servers each run the schedule, only one does this).

**Next: [Files: PDF, Excel and CSV](11-files.md).**
