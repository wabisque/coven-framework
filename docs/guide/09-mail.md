# Mail

A **mailable** is a class that says what an email contains. You send it with `Mail`, or put it on the queue to be sent in the background.

## Write one

Make `app/Mail/WelcomeMail.ts` (there's no generator yet: copy `VerifyEmailMail.ts`, which the sign-in kit made for you):

```ts
import { config, Mailable } from "@coven-js/coven";

export default class WelcomeMail extends Mailable {
  readonly name: string;

  constructor(name: string) {
    super();
    this.name = name;
  }

  build() {
    this.subject(`Welcome to ${config("app.name")}`)
      .greeting(`Hello ${this.name},`)
      .line("Your child's place is confirmed.")
      .action("See the timetable", `${config("app.frontendUrl")}/timetable`)
      .line("Thank you.");
  }
}
```

`build()` describes the mail as a few kinds of lines, as Laravel's `MailMessage` does, and Coven makes a plain-text and an HTML version from them: a `greeting`, any number of `line`s, an `action` (a button with a link), more `line`s, and a sign-off. You don't write any HTML.

Need your own layout? `.html("<p>…</p>")` and `.text("…")` give the bodies yourself, and `.from(…)` / `.replyTo(…)` say who it's from. For a template made with a view, see `Views in mail` in the [reference](../../packages/coven/README.md#views-in-mail).

## Send it

```ts
import { Mail } from "@coven-js/coven";

await Mail.to(student.email).send(new WelcomeMail(student.first_name));          // an address…
await Mail.to(user).send(new WelcomeMail(user.name));                           // …or a user (their `email`)
await Mail.to("ama@example.com").cc("office@example.com").send(mail);           // also `bcc`
```

`send()` returns when the mail server has taken the message. If it fails, it throws (an `SmtpError`), and **the request that was sending it fails with it**. Which is why you'll usually want to...

## ...queue it

```ts
await Mail.to(user).queue(new WelcomeMail(user.name));            // sent by a worker
await Mail.to(user).queue(new WelcomeMail(user.name), 60);        // …in a minute
```

The mail is *built when you queue it* (its subject, text and links are fixed then); the worker sends the finished message. It's tried three times (after 10 seconds, then 60); if it still fails, it's kept with the failed jobs ([Queues](10-queues-and-scheduler.md)).

With `QUEUE_CONNECTION=sync` (the default in development) "queued" mail is sent right away, inside the request, so nothing seems different. In production, set `QUEUE_CONNECTION=database` and run a worker, or queued mail will sit in the `jobs` table forever.

> **Mistake:** `QUEUE_CONNECTION=database` with no `node coven queue:work` running. The mail is queued, no error appears, and nothing arrives.

The sign-in kit queues its mails and, if even *queuing* fails, logs it and carries on, so that a mail problem doesn't stop someone registering.

## Where mail goes: `MAIL_MAILER`

| `MAIL_MAILER` | What happens |
|---|---|
| `log` (the starter's default) | the mail is **printed in the terminal** that runs the server (or the queue worker): you copy the link out of it |
| `smtp` | sent for real, to the server in `MAIL_HOST` |
| `array` | kept in memory: for tests |

For real sending you need the details of whoever sends your mail (your school's email host, or a service such as Mailtrap, Postmark, Brevo or Amazon SES):

```ini
MAIL_MAILER=smtp
MAIL_HOST=smtp.example.com
MAIL_PORT=587                 # 465: encrypted from the start (tls); 587: starttls
MAIL_USERNAME=…
MAIL_PASSWORD=…
MAIL_FROM_ADDRESS=office@school.example
MAIL_FROM_NAME="Greenfield School"
```

Coven picks the encryption by the port (465 `tls`, 587 `starttls`) and **refuses to send a password in the clear** to a server that doesn't offer encryption. To try mail without sending any, run a catcher such as [Mailpit](https://mailpit.axllent.org) and point at it: `MAIL_HOST=127.0.0.1 MAIL_PORT=1025`.

> **Mistake:** a `MAIL_FROM_ADDRESS` your mail provider hasn't verified. Many providers accept the mail and drop it, or reject it. Use an address on a domain you've set up with them.

When a send fails, the error carries the server's own words: `The server answered 550 5.1.1 No such user to RCPT`. A `4xx` is temporary (`error.temporary` is true); a `5xx` won't succeed if you try again.

## Attach a file

```ts
build() {
  this.subject(`Report for ${this.name}`)
    .line("It's attached.")
    .attachData(pdfBytes, "report.pdf")                          // bytes you made
    .attach("/srv/school/handbook.pdf", { as: "Handbook.pdf" }); // a file on disk
}
```

All attachments together may be **10 MiB**: more is an error when the mail is built. A queued mail carries its files inside the job, so for anything big send a link instead. To make a PDF or a spreadsheet to attach, see [Files](11-files.md).

## Test it

Never send real mail in a test:

```ts
import { Mail } from "@coven-js/coven";

const mail = Mail.fake();
await new SendWelcome(student.id).handle();

mail.assertSent(WelcomeMail, (sent, message) => message.to[0]?.address == "parent@example.test" && sent.name == "Ama");
mail.assertQueued(WelcomeMail);      // for Mail…queue()
mail.assertNothingSent();
```

See [Testing](07-testing.md#things-that-send-queue-or-fire-fakes).

**Next: [Queues and the scheduler](10-queues-and-scheduler.md).**
