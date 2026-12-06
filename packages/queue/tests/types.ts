// What TypeScript makes of queues (H28): a job's dispatch() takes its constructor's arguments, a connection's settings are a
// union by its driver, and the fake's checks are given the job's class. Checked by `tsc -p packages/queue/tests`, never run.
import { Job, Queue } from "@coven-js/queue";
import type { QueueConnectionConfig } from "@coven-js/queue";

class SendReminder extends Job {
  readonly invoice: number;

  constructor(invoice: number) {
    super();
    this.invoice = invoice;
    this.tries = 3;
  }

  handle() {}
}

export async function queues() {
  await SendReminder.dispatch(12);
  await Queue.push(new SendReminder(12).onQueue("mail").delay(60));
  // @ts-expect-error: dispatch() takes the constructor's arguments, a number.
  await SendReminder.dispatch("twelve");
  // @ts-expect-error: dispatch() takes the constructor's arguments, one.
  await SendReminder.dispatch();

  const fake = Queue.fake();
  fake.assertPushed(SendReminder, (job, queue) => job.invoice == 12 && queue == "mail");
  // @ts-expect-error: the check is given a SendReminder, which has no customer.
  fake.assertPushed(SendReminder, (job) => job.customer == "");

  const database: QueueConnectionConfig = { driver: "database", connection: null, table: "jobs", queue: "default", retryAfter: 90 };
  // @ts-expect-error: a sync connection has no table.
  const sync: QueueConnectionConfig = { driver: "sync", table: "jobs" };

  return [database, sync];
}
