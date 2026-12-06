import { randomUUID } from "node:crypto";
import { CacheManager } from "@coven-js/cache";
import { Command, CommandError } from "@coven-js/console";
import { RESTART_KEY } from "#internal/queue";

// `queue:restart` (H28), as Laravel's: asks every `queue:work` to stop after the job it's on, so a deploy's new code is the code that runs
// them — a supervisor starts each again. It writes a new value to the cache, which each worker reads between jobs, so it reaches workers in other
// processes and on other machines if they share the cache: the database store, not `array`.
export default class QueueRestartCommand extends Command.signature("queue:restart") {
  override readonly description = "Ask the queue workers to restart after their current job";

  async handle() {
    if(!this.app.has(CacheManager))
      throw new CommandError("Restarting workers goes through the cache, and the app has none: register CacheServiceProvider.");

    const manager = this.app.make(CacheManager);

    await manager.store().forever(RESTART_KEY, `${Date.now()}-${randomUUID().slice(0, 8)}`);

    if(manager.config.stores[manager.config.default]?.driver == "array")
      this.warn("The cache is the array store, which only this process can see: a worker in another process won't hear this. Use the database store.");

    this.info("Asked the workers to restart: each stops after the job it's on.");

    return 0;
  }
}
