// Notifications (H32): sent to a notifiable by the channels they name — mail, queued for a worker or sent at once, built when it's sent;
// the database, kept as JSON for the notifiable to read, mark read and delete; channels of one's own; what's refused;
// Notifications.fake() and its assertions. On MySQL, when there's MySQL at DB_HOST: the table, and the inbox over it.
import { AssertionError } from "node:assert";
import { mkdir, mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { ArrayBroadcaster, Broadcast, BroadcastManager, BroadcastServiceProvider } = await import("@coven-js/broadcasting");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { MailManager, MailMessage, MailServiceProvider } = await import("@coven-js/mail");
const { Notification, NotificationManager, Notifications, NotificationServiceProvider } = await import("@coven-js/notifications");
const { QueueManager, QueueServiceProvider, Worker } = await import("@coven-js/queue");
const { dateOf, notificationsConfigOf, utcText } = await import("@coven-js/notifications/internal/notifications");

class User {
  constructor(id, name, email) {
    this.id = id;
    this.name = name;
    this.email = email;
  }
}

class Team {
  constructor(id) {
    this.id = id;
  }

  routeNotificationForMail() {
    return "team@mensah.test";
  }
}

class Anonymous {}

class InvitationAccepted extends Notification {
  constructor(who, channels = ["mail", "database"]) {
    super();
    this.who = who;
    this.channels = channels;
  }

  via() {
    return this.channels;
  }

  toMail(notifiable) {
    return new MailMessage().subject(`${this.who} joined`).greeting(`Hello ${notifiable.name ?? "there"},`).line(`${this.who} accepted your invitation.`);
  }

  toDatabase() {
    return { message: `${this.who} accepted your invitation.`, who: this.who };
  }
}

class OnlyArray extends Notification {
  via() {
    return ["database"];
  }

  toArray() {
    return { kind: "array" };
  }
}

class NoMail extends Notification {
  via() {
    return ["mail"];
  }
}

class NoDatabase extends Notification {
  via() {
    return ["database"];
  }
}

class Unknown extends Notification {
  via() {
    return ["sms"];
  }
}

const throws = async run => {
  try {
    await run();

    return null;
  } catch(error) {
    return error.message;
  }
};
const ama = new User(7, "Ama Mensah", "ama@mensah.test");
const config = {
  app: { name: "Ledger" },
  mail: { default: "array", mailers: { array: { transport: "array" } }, from: { address: "hello@ledger.test", name: "Ledger" } },
  queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: [] },
};
const make = (settings = config, providers = []) => new Application({ providers: [MailServiceProvider, QueueServiceProvider, NotificationServiceProvider, ...providers], config: settings });

// ---------- Mail ----------
{
  const app = make();
  const transport = app.make(MailManager).mailer().transport;
  const queue = app.make(QueueManager).connection();
  const coven = app.make(NotificationManager);

  await coven.send(ama, new InvitationAccepted("Ivy", ["mail"]));
  check("by mail: toMail() built when it's sent, the finished mail queued for a worker — nothing sent yet", transport.messages.length == 0 && queue.jobs.length == 1 && JSON.parse(queue.jobs[0].payload).job == "SendQueuedMessage");
  await new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01 });
  const [mail] = transport.messages;
  check("…the worker sends it: to the notifiable's email and name, its subject and lines as toMail() said", mail.to[0].address == "ama@mensah.test" && mail.to[0].name == "Ama Mensah" && mail.subject == "Ivy joined" && mail.text.includes("Hello Ama Mensah,") && mail.text.includes("Ivy accepted your invitation."), JSON.stringify(mail?.to));

  transport.flush();
  const notification = new InvitationAccepted("Esi", ["mail"]);

  notification.queued = false;
  await coven.send(ama, notification);
  check("…a notification that says it isn't queued is sent at once", transport.messages.length == 1 && queue.jobs.length == 0 && transport.messages[0].subject == "Esi joined");

  transport.flush();
  const delayed = new InvitationAccepted("Kofi", ["mail"]);

  delayed.delay = 60;
  await coven.send(ama, delayed);
  check("…or after a delay", queue.jobs.length == 1 && queue.jobs[0].availableAt > Math.floor(Date.now() / 1000) + 50);
  queue.jobs.length = 0;

  await coven.send(new Team(3), new InvitationAccepted("Yaw", ["mail"]));
  const routed = JSON.parse(queue.jobs[0].payload).data.message;
  check("a notifiable's routeNotificationForMail() says where its mail goes, and it has no name to be addressed by", routed.to[0].address == "team@mensah.test" && routed.to[0].name === null, JSON.stringify(routed.to));
  queue.jobs.length = 0;

  await coven.send([ama, new User(8, "Kofi Boateng", "kofi@mensah.test")], new InvitationAccepted("Ivy", ["mail"]));
  check("sent to several notifiables, each its own mail", queue.jobs.length == 2 && queue.jobs.map(job => JSON.parse(job.payload).data.message.to[0].address).join() == "ama@mensah.test,kofi@mensah.test");

  check("what's refused: a mail with no toMail(), a notifiable with no email, a channel there isn't, said by name", await throws(() => coven.send(ama, new NoMail())) == "NoMail goes by mail, but has no toMail() to say what the mail is." && await throws(() => coven.send(new Anonymous(), new InvitationAccepted("x", ["mail"]))) == "Anonymous has no email to send a InvitationAccepted to: give it an email, or a routeNotificationForMail()." && (await throws(() => coven.send(ama, new Unknown()))).startsWith("There's no notification channel named sms: Coven has mail, database and broadcast;"));
}

// ---------- Broadcast ----------
{
  const settings = { ...config, broadcasting: { default: "array", connections: { array: { driver: "array" } } } };
  const app = make(settings, [BroadcastServiceProvider]);
  const queue = app.make(QueueManager).connection();
  const coven = app.make(NotificationManager);
  class Pushed extends Notification {
    constructor(via = ["broadcast"], where) {
      super();
      this.channels = via;
      this.where = where;
    }

    via() {
      return this.channels;
    }

    toBroadcast() {
      return { message: "Ivy joined" };
    }

    broadcastOn() {
      return this.where;
    }
  }

  class FromDatabase extends Notification {
    via() {
      return ["broadcast"];
    }

    toDatabase() {
      return { message: "from the database's" };
    }
  }

  class Nothing extends Notification {
    via() {
      return ["broadcast"];
    }
  }

  await coven.send(ama, new Pushed());
  const [queued] = queue.jobs;
  const array = app.make(BroadcastManager).connection();
  check("by broadcast: queued for a worker, as mail is — nothing pushed yet", queue.jobs.length == 1 && JSON.parse(queued.payload).job == "BroadcastEvent" && array.broadcasts.length == 0);
  await new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01 });
  const [pushed] = array.broadcasts;
  check("…the worker pushes it to its notifiable's private channel (class lowercased, id), as the event notification, with its id and class", pushed?.event == "notification" && pushed.channels.join() == "private-user.7" && pushed.data.message == "Ivy joined" && pushed.data.type == "Pushed" && /^[0-9a-f-]{36}$/.test(pushed.data.id), JSON.stringify(pushed));

  const fake = Broadcast.fake();

  const live = new Pushed(["broadcast"]);

  live.queued = false;
  await coven.send(ama, live);
  const direct = fake.sent("notification")[0];
  check("queued = false: pushed at once, under the id the notification has", queue.jobs.length == 0 && direct?.data.id == live.id && live.id !== null);

  const team = new Pushed(["broadcast"], ["private-team.3", "orders"]);

  team.queued = false;
  await coven.send(ama, team);
  check("broadcastOn(): the channels it names, instead of the notifiable's own", fake.sent("notification")[1]?.channels.join() == "private-team.3,orders");

  const database = new FromDatabase();

  database.queued = false;
  await coven.send(ama, database);
  check("with no toBroadcast(), what toDatabase() says", fake.sent("notification")[2]?.data.message == "from the database's");
  check("what's refused: nothing to say by broadcast, said", await throws(() => coven.send(ama, new Nothing())) == "Nothing goes by broadcast, but has no toBroadcast() to say what's pushed.");
  fake.restore();
  check("Broadcast.fake() put the app's own broadcasting back: the array connection", app.make(BroadcastManager).connection() instanceof ArrayBroadcaster);
}

// ---------- A channel of one's own ----------
{
  const app = make();
  const sent = [];

  Notifications.extend("sms", { async send(notifiable, notification) { sent.push(`${notifiable.name}: ${notification.constructor.name}`); } });
  class ByText extends Notification {
    via() {
      return ["sms"];
    }
  }

  await Notifications.send(ama, new ByText());
  check("Notifications.extend(): a channel of one's own, by the name a notification gives it", sent.join() == "Ama Mensah: ByText" && app !== null);
}

// ---------- Faking ----------
{
  const app = make();
  const fake = Notifications.fake();

  await Notifications.send(ama, new InvitationAccepted("Ivy"));
  await Notifications.send([ama, new User(8, "Kofi", "k@mensah.test")], new OnlyArray());
  check("Notifications.fake(): what's sent is kept, with the channels it would have gone by, and nothing's mailed or written", fake.notifications.length == 3 && fake.notifications[0].channels.join() == "mail,database" && app.make(MailManager).mailer().transport.messages.length == 0 && app.make(QueueManager).connection().jobs.length == 0);
  check("…assertSentTo(), by object or by class and id, with a check; assertSentTimes(); assertNotSentTo()", !throwsAssertion(() => fake.assertSentTo(ama, InvitationAccepted, (notification, channels) => notification.who == "Ivy" && channels.includes("database"))) && !throwsAssertion(() => fake.assertSentTo(new User(8, "Someone else", "x"), OnlyArray)) && !throwsAssertion(() => fake.assertSentTimes(OnlyArray, 2)) && !throwsAssertion(() => fake.assertNotSentTo(new User(9, "No one", "x"), InvitationAccepted)));
  check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertSentTo(ama, NoMail)) && throwsAssertion(() => fake.assertSentTo(ama, InvitationAccepted, notification => notification.who == "Esi")) && throwsAssertion(() => fake.assertSentTimes(OnlyArray, 1)) && throwsAssertion(() => fake.assertNotSentTo(ama, InvitationAccepted)) && throwsAssertion(() => fake.assertNothingSent()));
}

// ---------- The configuration, the times ----------
check("the configuration: a notifications table on the default connection, with none; a table and connection of its own", JSON.stringify(notificationsConfigOf(undefined)) == '{"table":"notifications","connection":null}' && JSON.stringify(notificationsConfigOf({ table: "alerts", connection: "audit" })) == '{"table":"alerts","connection":"audit"}');
check("…what it can't be: said", await throws(() => notificationsConfigOf({ table: 3 })) == "The notifications configuration's table must be the table's name." && await throws(() => notificationsConfigOf({ connection: 5 })) == "The notifications configuration's connection must be a database connection's name, or null for the default one.");
check("a time as the table keeps it (UTC, milliseconds) and as it's read: the text, or a Date a driver made", utcText(new Date("2026-11-29T08:00:01.234Z")) == "2026-11-29 08:00:01.234" && dateOf("2026-11-29 08:00:01.234").toISOString() == "2026-11-29T08:00:01.234Z" && dateOf(new Date(5)).getTime() == 5 && dateOf(null) === null);

// ---------- The command ----------
{
  const base = await mkdtemp(join(tmpdir(), "coven-notifications-"));

  await mkdir(join(base, "database", "migrations"), { recursive: true });

  const out = { text: "", write(chunk) { out.text += chunk; } };
  const app = new Application({ basePath: base, providers: [DatabaseServiceProvider, NotificationServiceProvider], config: { database: { default: "mysql", connections: { mysql: { driver: "mysql", database: "none" } } } } });
  const code = await new ConsoleKernel(app, { stdout: out, stderr: out }).handle(["make:notifications-table"]);
  const [file = ""] = await readdir(join(base, "database", "migrations"));
  const stub = await readFile(join(base, "database", "migrations", file), "utf8");
  check("make:notifications-table writes the table's migration", code == 0 && /_create_notifications_table\.ts$/.test(file) && stub.includes('table.uuid("id").primary();') && stub.includes('table.index(["notifiable_type", "notifiable_id"]);'), out.text);
}

// ---------- On MySQL, when there's MySQL at DB_HOST ----------
const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);

await probe.disconnect();

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const live = make({ ...config, database: { default: "mysql", connections: { mysql: connection } }, notifications: { table: "coven_notifications" } }, [DatabaseServiceProvider]);
  const db = live.make(DatabaseManager);
  const schema = db.connection().schema();

  await schema.dropIfExists("coven_notifications");
  await schema.create("coven_notifications", table => {
    table.uuid("id").primary();
    table.string("type");
    table.string("notifiable_type");
    table.unsignedBigInteger("notifiable_id");
    table.text("data");
    table.timestamp("read_at", 3).nullable();
    table.timestamp("created_at", 3);
    table.timestamp("updated_at", 3);
    table.index(["notifiable_type", "notifiable_id"]);
  });

  try {
    const kofi = new User(8, "Kofi Boateng", "kofi@mensah.test");

    await Notifications.send(ama, new InvitationAccepted("Ivy", ["database"]));
    await new Promise(resolve => setTimeout(resolve, 5));
    await Notifications.send(ama, new OnlyArray());
    await Notifications.send(kofi, new InvitationAccepted("Esi", ["database"]));

    const mine = await Notifications.for(ama).list();
    check("MySQL: kept for the notifiable by the database channel — its class, its data as JSON, unread — newest first, each its notifiable's own", mine.total == 2 && mine.unread == 2 && mine.notifications.map(each => each.type).join() == "OnlyArray,InvitationAccepted" && mine.notifications[1].data.message == "Ivy accepted your invitation." && mine.notifications[0].data.kind == "array" && mine.notifications.every(each => each.readAt === null && each.createdAt instanceof Date && /^[0-9a-f-]{36}$/.test(each.id)), JSON.stringify(mine.notifications.map(each => each.type)));
    check("…each under an ordered UUID — they sort as they were made, which is what puts two sent in one millisecond in order", mine.notifications.every(each => /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab]/.test(each.id)) && mine.notifications[0].id > mine.notifications[1].id);
    check("…and not another's", (await Notifications.for(kofi).list()).total == 1 && (await Notifications.for(new User(99, "No one", "x")).list()).total == 0);

    const [newest, oldest] = mine.notifications;
    check("markAsRead(): theirs and unread, once; another's id is none", await Notifications.for(ama).markAsRead(newest.id) === true && await Notifications.for(ama).markAsRead(newest.id) === false && await Notifications.for(kofi).markAsRead(oldest.id) === false && (await Notifications.for(ama).find(newest.id)).readAt instanceof Date && await Notifications.for(ama).unreadCount() == 1);
    check("…the unread ones; paged", (await Notifications.for(ama).list({ unread: true })).notifications.map(each => each.id).join() == oldest.id && (await Notifications.for(ama).list({ perPage: 1, page: 2 })).notifications[0].id == oldest.id && (await Notifications.for(ama).list({ perPage: 1 })).total == 2);
    check("markAllAsRead(): how many; delete(): theirs", await Notifications.for(ama).markAllAsRead() == 1 && await Notifications.for(ama).unreadCount() == 0 && await Notifications.for(ama).delete(oldest.id) === true && await Notifications.for(ama).delete(oldest.id) === false && (await Notifications.for(ama).list()).total == 1);

    check("what a notifiable with no id is refused, said", await throws(() => Notifications.send(new Anonymous(), new OnlyArray())) == "Anonymous has no id to keep a notification under: it needs an id, a number or text." && await throws(() => Notifications.send(ama, new NoDatabase())) == "NoDatabase goes by the database, but has no toDatabase() to say what's kept.");
  } finally {
    await schema.dropIfExists("coven_notifications");
    await db.disconnect();
  }
}

function throwsAssertion(run) {
  try {
    run();

    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}
