import { Command } from "@coven-js/console";
import QueueManager from "#queue/QueueManager";
import { payloadOf } from "#internal/queue";

// `queue:failed` (H28): the jobs that failed for good, newest last.
export default class FailedCommand extends Command.signature("queue:failed") {
  override readonly description = "List the jobs that failed";

  async handle() {
    const failed = await this.app.make(QueueManager).failed().all();

    if(!failed.length) {
      this.info("No failed jobs.");

      return 0;
    }

    this.table(["ID", "UUID", "Connection", "Queue", "Job", "Failed at"], failed.map((job) => {
      const name = (() => {
        try {
          return payloadOf(job.payload).job;
        } catch {
          return "?";
        }
      })();

      return [job.id, job.uuid, job.connection, job.queue, name, new Date(job.failedAt * 1000).toISOString().slice(0, 19).replace("T", " ")];
    }));

    return 0;
  }
}
