// Queued mail (H28): the mail built when it's queued, the finished message carried by a job and sent by a worker — the same
// as send() would have, its Mailable not needed again; after a delay; sent again if the server fails, failed for good after
// three tries; Mail.fake()'s queued mail and its assertions.
import { AssertionError } from "node:assert";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Mail, Mailable, MailManager, MailServiceProvider, SendQueuedMessage } = await import("@coven-js/mail");
const { Queue, QueueManager, QueueServiceProvider, Worker } = await import("@coven-js/queue");

class ResetPasswordMail extends Mailable {
  constructor(url) {
    super();
    this.url = url;
  }

  build() {
    this.subject("Reset your password").greeting("Hello Ama,").line("You asked to reset your password.").action("Reset password", this.url);
  }
}

const config = {
  app: { name: "Ledger" },
  mail: { default: "array", mailers: { array: { transport: "array" } }, from: { address: "hello@ledger.test", name: "Ledger" } },
  queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: [] },
};
const app = new Application({ providers: [MailServiceProvider, QueueServiceProvider], config });
const transport = app.make(MailManager).mailer().transport;
const queue = app.make(QueueManager);
const work = () => new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01 });
const realNow = Date.now;
const later = seconds => {
  const base = realNow();

  Date.now = () => base + seconds * 1000;
};
const ama = { email: "ama@mensah.test", name: "Ama Mensah" };

await Mail.to(ama).cc("esi@mensah.test").queue(new ResetPasswordMail("https://ledger.test/r?token=1"));
check("queue(): the mail's built and queued, nothing sent yet", transport.messages.length == 0 && await queue.connection().size("default") == 1);
await work();
const [message] = transport.messages;
const rendered = await new ResetPasswordMail("https://ledger.test/r?token=1").render("Ledger");
check("…a worker sends the message that was built: its subject, text and HTML as send() would have given, to and cc", message?.subject == "Reset your password" && message.text == rendered.text && message.html == rendered.html && message.to[0].address == "ama@mensah.test" && message.to[0].name == "Ama Mensah" && message.cc[0].address == "esi@mensah.test" && message.from.address == "hello@ledger.test", JSON.stringify(message));
check("…its class's name kept, the Mailable itself gone: it went as the message", message?.name == "ResetPasswordMail" && message.mailable === null);

transport.flush();
await Mail.to(ama).queue(new ResetPasswordMail("https://ledger.test/r?token=2"), 60);
await work();
check("queue() after a delay: not sent until it's passed", transport.messages.length == 0);
later(61);
await work();
Date.now = realNow;
check("…then sent", transport.messages.length == 1 && transport.messages[0].text.includes("token=2"));

// A mail server that fails.
transport.flush();
const send = transport.send.bind(transport);
let failures = 2;

transport.send = async message => {
  if(failures-- > 0)
    throw new Error("The server answered 421 Too busy to DATA");

  await send(message);
};
await Mail.to(ama).queue(new ResetPasswordMail("https://ledger.test/r?token=3"));
await work();
check("a mail server that fails: the job's released to be tried again, nothing lost", transport.messages.length == 0 && await queue.connection().size("default") == 1 && queue.connection().jobs[0].attempts == 1);
later(11);
await work();
later(11 + 61);
await work();
Date.now = realNow;
check("…after 10 seconds and then 60: sent on the third try", transport.messages.length == 1 && transport.messages[0].text.includes("token=3") && await queue.connection().size("default") == 0 && (await queue.failed().all()).length == 0);

failures = 99;
transport.flush();
await Mail.to(ama).queue(new ResetPasswordMail("https://ledger.test/r?token=4"));
await work();
later(11);
await work();
later(11 + 61);
await work();
Date.now = realNow;
const [failed] = await queue.failed().all();
check("…one that fails three times fails for good, kept with the failed jobs, with the server's words", transport.messages.length == 0 && failed?.exception.includes("The server answered 421 Too busy to DATA") && JSON.parse(failed.payload).job == "SendQueuedMessage" && JSON.parse(failed.payload).tries == 3);
check("SendQueuedMessage is the job queued mail is: found by the worker through MailServiceProvider, not app/Jobs", new SendQueuedMessage("array", {}).tries == 3);

// Mail.fake().
{
  const fake = Mail.fake();

  check("Mail.fake(): nothing queued yet", !throwsAssertion(() => fake.assertNothingQueued()));
  await Mail.to(ama).queue(new ResetPasswordMail("https://ledger.test/r?token=5"), 30);
  check("…queued mail kept, not queued and not sent", fake.queuedMail.length == 1 && fake.queuedMail[0].delay == 30 && fake.queuedMail[0].message.subject == "Reset your password" && fake.messages.length == 0 && await queue.connection().size("default") == 0);
  check("…assertQueued(), with a check; assertQueuedTimes(); assertNotQueued() — and what's queued isn't sent", !throwsAssertion(() => fake.assertQueued(ResetPasswordMail, (mail, queued) => mail.url.endsWith("token=5") && queued.to[0].address == "ama@mensah.test")) && !throwsAssertion(() => fake.assertQueuedTimes(ResetPasswordMail, 1)) && !throwsAssertion(() => fake.assertNotQueued(ResetPasswordMail, mail => mail.url.endsWith("token=6"))) && !throwsAssertion(() => fake.assertNothingSent()));
  check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertQueued(ResetPasswordMail, mail => mail.url.endsWith("token=6"))) && throwsAssertion(() => fake.assertQueuedTimes(ResetPasswordMail, 2)) && throwsAssertion(() => fake.assertNotQueued(ResetPasswordMail)) && throwsAssertion(() => fake.assertNothingQueued()));
}

function throwsAssertion(run) {
  try {
    run();

    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}

// What Queue.fake() does to mail: it's a job, so it's kept as one.
{
  new Application({ providers: [MailServiceProvider, QueueServiceProvider], config });

  const fake = Queue.fake();

  await Mail.to(ama).queue(new ResetPasswordMail("https://ledger.test/r?token=7"));
  check("Queue.fake() sees queued mail as the job it is", fake.pushed(SendQueuedMessage).length == 1 && fake.pushed(SendQueuedMessage)[0].message.subject == "Reset your password");
}
