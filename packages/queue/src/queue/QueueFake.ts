import { AssertionError } from "node:assert";
import type { QueueConfig } from "#queue";
import type Job from "#queue/Job";
import QueueManager from "#queue/QueueManager";
import { controlOf } from "#internal/queue";
import type { Application } from "@coven-js/foundation";

// What Queue.fake() puts in the app's QueueManager's place (H28), as Laravel's: what's pushed is kept, not queued, and
// nothing runs; the assertions say what was — each a node:assert AssertionError when it wasn't.
export default class QueueFake extends QueueManager {
  readonly pushedJobs: { job: Job; connection: string; queue: string; delay: number }[] = [];

  constructor(app: Application, config: QueueConfig) {
    super(app, config);
  }

  override async push(job: Job): Promise<void> {
    const control = controlOf(job);
    const connection = control.connection ?? this.config.default;

    this.pushedJobs.push({ job, connection, queue: control.queue ?? this.queueOf(connection), delay: control.delay });
  }

  // The jobs of a class pushed, and that the check holds of, if one's given.
  pushed<TJob extends Job>(type: abstract new (...args: never[]) => TJob, check: (job: TJob, queue: string) => boolean = () => true): TJob[] {
    return this.pushedJobs.flatMap(({ job, queue }) => job instanceof type && check(job, queue) ? [job] : []);
  }

  assertPushed<TJob extends Job>(type: abstract new (...args: never[]) => TJob, check?: (job: TJob, queue: string) => boolean): this {
    if(!this.pushed(type, check).length)
      throw new AssertionError({ message: `Expected ${type.name} to be pushed${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  assertPushedTimes<TJob extends Job>(type: abstract new (...args: never[]) => TJob, times: number): this {
    const count = this.pushed(type).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${type.name} to be pushed ${times} times; it was ${count}.` });

    return this;
  }

  assertNotPushed<TJob extends Job>(type: abstract new (...args: never[]) => TJob, check?: (job: TJob, queue: string) => boolean): this {
    if(this.pushed(type, check).length)
      throw new AssertionError({ message: `Expected ${type.name} not to be pushed${check ? " as checked" : ""}; it was.` });

    return this;
  }

  assertNothingPushed(): this {
    if(this.pushedJobs.length)
      throw new AssertionError({ message: `Expected nothing to be pushed; ${this.pushedJobs.length} jobs were.` });

    return this;
  }
}
