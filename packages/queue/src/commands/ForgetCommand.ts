import { Command } from "@coven-js/console";
import QueueManager from "#queue/QueueManager";

// `queue:forget` (H28): deletes a failed job, by id or uuid.
export default class ForgetCommand extends Command.signature("queue:forget {id : The id or uuid of the failed job}") {
  override readonly description = "Delete a failed job";

  async handle() {
    const id = this.argument("id");

    if(!await this.app.make(QueueManager).failed().forget(id)) {
      this.error(`No failed job matches ${id}.`);

      return 1;
    }

    this.info("The failed job was deleted.");

    return 0;
  }
}
