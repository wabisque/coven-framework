import { Command } from "@coven-js/console";
import QueueManager from "#queue/QueueManager";
import { now } from "#internal/queue";

// `queue:retry` (H28): pushes failed jobs again, by id or uuid, or all of them, each taken from the failed ones once it's pushed.
export default class RetryCommand extends Command.signature("queue:retry {id* : The ids or uuids of the failed jobs, or all}") {
  override readonly description = "Push failed jobs onto the queue again";

  async handle() {
    const manager = this.app.make(QueueManager);
    const failed = manager.failed();
    const given = this.argument("id");
    const ids = given.includes("all") ? (await failed.all()).map((job) => String(job.id)) : given;
    let missing = 0;

    for(const id of ids) {
      const job = await failed.find(id);

      if(!job) {
        this.error(`No failed job matches ${id}.`);
        missing++;

        continue;
      }

      await manager.connection(job.connection).push({ job: null, payload: job.payload, queue: job.queue, availableAt: now() });
      await failed.forget(String(job.id));
      this.info(`Pushed ${job.uuid} onto the ${job.queue} queue.`);
    }

    return missing ? 1 : 0;
  }
}
