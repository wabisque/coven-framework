import { Command } from "@coven-js/console";
import QueueManager from "#queue/QueueManager";

// `queue:flush` (H28): deletes every failed job.
export default class FlushCommand extends Command.signature("queue:flush") {
  override readonly description = "Delete all the failed jobs";

  async handle() {
    const count = await this.app.make(QueueManager).failed().flush();

    this.info(`${count} failed ${count == 1 ? "job was" : "jobs were"} deleted.`);

    return 0;
  }
}
