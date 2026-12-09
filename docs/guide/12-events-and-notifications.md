# Events and notifications

Both answer the same question: *something happened, and several other things should follow, without the code that caused it knowing about them.*

- An **event** is "a student was enrolled". Any number of **listeners** react: email the office, update a count, write an audit line.
- A **notification** is "tell this person something", by the channels you choose: email, the in-app bell (the database), a live push.

Neither is switched on in a new project, so the first step in each is to register it.

## Events

### 1. The event

```sh
node coven make:event StudentEnrolled
```

A plain class carrying **what happened**, as ids and plain values:

```ts
// app/Events/StudentEnrolled.ts
export default class StudentEnrolled {
  readonly student: number;
  readonly classroom: number;

  constructor(student: number, classroom: number) {
    this.student = student;
    this.classroom = classroom;
  }
}
```

### 2. A listener

Three kinds. The simplest is a function; a class with `handle(event)` is the same with a name; and a **queued listener** runs in the background by a worker.

```sh
node coven make:listener SendEnrolmentNotice --queued --event=StudentEnrolled   # app/Listeners/SendEnrolmentNotice.ts, a queued one
node coven make:listener LogEnrolment --event=StudentEnrolled                   # app/Handlers/LogEnrolment.ts, a plain one
```

**A queued listener is in `app/Listeners`, a plain one in `app/Handlers`.** The worker reads every file in `app/Jobs` and `app/Listeners` as a job and stops at one that isn't, so a plain listener there would stop `queue:work`. A queued listener, which is a job:

```ts
// app/Listeners/SendEnrolmentNotice.ts
import type { EventData } from "@coven-js/coven";
import { Notifications, QueuedListener } from "@coven-js/coven";
import type StudentEnrolled from "#app/Events/StudentEnrolled";
import EnrolmentConfirmed from "#app/Notifications/EnrolmentConfirmed";
import Student from "#app/Models/Student";
import User from "#app/Models/User";

export default class SendEnrolmentNotice extends QueuedListener<StudentEnrolled> {
  async handleEvent({ student }: EventData<StudentEnrolled>) {
    const found = await Student.findOrFail(student);              // find what it needs now
    const office = await User.where("email", "office@example.test").first();

    if(office)
      await Notifications.send(office, new EnrolmentConfirmed(found.full_name));
  }
}
```

A queued listener is a [job](10-queues-and-scheduler.md): it's given the event's **properties** (not the event itself, which is rebuilt from JSON), so keep ids in events, as above.

### 3. Say what listens to what

```ts
// app/Providers/EventServiceProvider.ts
import type { ListenMap } from "@coven-js/coven";
import { EventServiceProvider as BaseEventServiceProvider } from "@coven-js/coven";
import StudentEnrolled from "#app/Events/StudentEnrolled";
import SendEnrolmentNotice from "#app/Listeners/SendEnrolmentNotice";

export default class EventServiceProvider extends BaseEventServiceProvider {
  override listen(): ListenMap {
    return [
      [StudentEnrolled, [SendEnrolmentNotice, (event: StudentEnrolled) => console.log("enrolled:", event.student)]],
    ];
  }
}
```

and add it to `providers` in `bootstrap/app.ts`, next to the others:

```ts
providers: [
  …
  EventServiceProvider,
  // @coven:providers
  AppServiceProvider,
  RouteServiceProvider,
],
```

> **Mistake:** writing the listener and forgetting to register the provider. Nothing happens and nothing complains: `Event.dispatch` with no listener is not an error.

### 4. Fire it

```ts
import { Event } from "@coven-js/coven";

await Event.dispatch(new StudentEnrolled(student.id, classroom.id));
```

Listeners run **in order, each awaited**. A listener that returns `false` stops the ones after it; one that throws stops the rest and the error reaches *you*, the dispatcher. That's the reason to make slow or fallible work a **queued** listener: the request doesn't wait, and a failure is retried.

Model events (`creating`, `saved`, …) are the database's own and don't go through this. See `Model.creating()` and observers in the [reference](../../packages/coven/README.md).

### Test it

```ts
const events = Event.fake();                            // listeners aren't called

await Event.dispatch(new StudentEnrolled(3, 1));        // …or a request that does

events.assertDispatched(StudentEnrolled, (event) => event.student == 3);
events.assertDispatchedTimes(StudentEnrolled, 1);
events.assertNothingDispatched();
events.restore();                                       // the real ones again
```

## Notifications

### 1. Switch them on

```ts
// bootstrap/app.ts: add NotificationServiceProvider to the imports and to providers
```

```sh
node coven make:notification EnrolmentConfirmed    # app/Notifications/EnrolmentConfirmed.ts
node coven make:notifications-table      # for the in-app list
node coven migrate
```

### 2. The notification

```ts
// app/Notifications/EnrolmentConfirmed.ts
import { MailMessage, Notification } from "@coven-js/coven";

export default class EnrolmentConfirmed extends Notification {
  readonly name: string;

  constructor(name: string) {
    super();
    this.name = name;
  }

  via() {
    return ["mail", "database"];                    // the channels
  }

  toMail() {
    return new MailMessage().subject(`${this.name} is enrolled`).greeting("Hello,").line(`${this.name} has been enrolled.`);
  }

  toDatabase() {
    return { message: `${this.name} has been enrolled.` };       // anything JSON
  }
}
```

### 3. Send it

```ts
await Notifications.send(user, new EnrolmentConfirmed("Ama Owusu"));        // or an array of users
```

| channel | what it does |
|---|---|
| `mail` | builds `toMail()` and **queues** the finished mail (set `queued = false` on the notification to send it in the request, `delay = 60` to wait). The person needs an `email` |
| `database` | keeps `toDatabase()` as JSON in the `notifications` table, at once |
| `broadcast` | pushes it live to the person's open pages ([Broadcasting](../../packages/coven/README.md#broadcasting)) |
| your own | `Notifications.extend("sms", { send(notifiable, notification) { … } })`, then name it in `via()` |

### 4. Show them in the app (the bell)

```ts
const notices = Notifications.for(user);

await notices.list({ unread: true, page: 1, perPage: 20 });    // { notifications: […], total, unread }, newest first
await notices.unreadCount();
await notices.markAsRead(id);   await notices.markAllAsRead();   await notices.delete(id);
```

This is what `list()` gave when I ran it:

```json
{ "notifications": [ { "id": "01a256e3-…", "type": "EnrolmentConfirmed", "data": { "message": "Ama Owusu has been enrolled." }, "readAt": null, "createdAt": "2026-12-08T18:20:47.116Z" } ], "total": 1, "unread": 1 }
```

Each of those only reads **that user's own** notifications. There are no routes for them in the starter: write a small controller for the front end (`list`, `markAsRead`) that calls these with `request.user()`:

```ts
async list(request: Request) {
  const user = (await request.user())!;

  return Notifications.for(user).list({ unread: request.boolean("unread"), page: request.integer("page", 1) });
}
```

### Test it

```ts
const sent = Notifications.fake();                          // nothing is really sent

await Notifications.send(office, new EnrolmentConfirmed("Ama"));

sent.assertSentTo(office, EnrolmentConfirmed, (notification, channels) => notification.name == "Ama" && channels.includes("database"));
sent.assertNothingSent();
```

## Which to use

| You want | Use |
|---|---|
| "after X, do Y" inside your own code | an event with a listener (a queued one if it's slow) |
| a task for a worker, not tied to an event | a [job](10-queues-and-scheduler.md) |
| to tell a **person**, in one or more places | a notification |
| just one email | a [mail](09-mail.md) |

**Next: [Who may do what](13-authorisation.md).**
