import type { PushedJob, QueueDriver, ReservedJob } from "#queue";
import { now } from "#internal/queue";

// Jobs kept in memory (the "array" driver, H28), as Laravel's: for tests, and nothing runs them but a worker given the
// connection. `jobs` are those waiting, in the order pushed, the ones taken included.
export default class ArrayQueue implements QueueDriver {
  readonly jobs: { id: number; queue: string; payload: string; availableAt: number; attempts: number; reserved: boolean }[] = [];
  private next = 1;

  async push({ payload, queue, availableAt }: PushedJob): Promise<void> {
    this.jobs.push({ id: this.next++, queue, payload, availableAt, attempts: 0, reserved: false });
  }

  async pop(queues: readonly string[]): Promise<ReservedJob | null> {
    for(const queue of queues) {
      const job = this.jobs.find((each) => each.queue == queue && !each.reserved && each.availableAt <= now());

      if(!job)
        continue;

      job.reserved = true;
      job.attempts++;

      return {
        id: job.id,
        queue,
        payload: job.payload,
        attempts: job.attempts,
        delete: async () => {
          this.jobs.splice(this.jobs.indexOf(job), 1);
        },
        release: async (delay) => {
          job.reserved = false;
          job.availableAt = now() + delay;
        },
      };
    }

    return null;
  }

  async size(queue: string): Promise<number> {
    return this.jobs.filter((each) => each.queue == queue).length;
  }
}
