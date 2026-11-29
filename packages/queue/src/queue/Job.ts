import { controlOf, queueApplication } from "#internal/queue";
import QueueManager from "#queue/QueueManager";

// A job (H28), as Laravel's: work for a worker to do later, written as a class whose handle() does it.
//
//   export default class SendReminder extends Job {
//     tries = 3;
//     backoff = [30, 120];
//
//     readonly invoice: number;
//
//     constructor(invoice: number) {
//       super();
//       this.invoice = invoice;
//     }
//
//     async handle() { … }
//   }
//
//   await SendReminder.dispatch(12);
//   await Queue.push(new SendReminder(12).onQueue("mail").delay(60));
//
// What's kept is its own properties as JSON — `invoice` here — and a worker makes it again from them with its constructor
// not run, so keep what's needed as ids and plain values, and find the rest in handle(); anything that isn't JSON (a model, a
// Map) is refused when it's pushed. `tries`, `backoff` (seconds, or a list of them for each retry) and `timeout` (seconds)
// are the job's own, and so reserved. A job in `app/Jobs` is found by the worker; a class's name is its job's.
export default abstract class Job {
  // How many times it may be run, retries included: the worker's `--tries` (1) unless it says.
  tries: number | null = null;
  // Seconds to wait before running it again after it fails; a list, for each retry in turn.
  backoff: number | readonly number[] = 0;
  // Seconds it may run before it's counted a failure; none if null.
  timeout: number | null = null;

  // The name it's kept under, so a worker knows its class: the class's own, unless a subclass gives another.
  static get jobName(): string {
    return this.name;
  }

  // Makes the job and pushes it, as `await SendReminder.dispatch(12)`.
  static dispatch<TArgs extends unknown[], TJob extends Job>(this: new (...args: TArgs) => TJob, ...args: TArgs): Promise<void> {
    return queueApplication().make(QueueManager).push(new this(...args));
  }

  // Does the work. A job that throws is tried again, up to its tries, then failed.
  abstract handle(): unknown;

  // What to do when it has failed for good, after its last try: tell someone, undo what it began.
  failed?(error: Error): unknown;

  // The queue it's pushed to, and the connection, instead of the configuration's; and how long it waits before it may run.
  onQueue(queue: string): this {
    controlOf(this).queue = queue;

    return this;
  }

  onConnection(connection: string): this {
    controlOf(this).connection = connection;

    return this;
  }

  delay(seconds: number): this {
    controlOf(this).delay = seconds;

    return this;
  }
}
