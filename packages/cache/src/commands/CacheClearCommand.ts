import { Command } from "@coven-js/console";
import CacheManager from "#cache/CacheManager";

// `cache:clear` (H18): forgets everything in a store, the default one unless named — rate limits' counts too.
export default class CacheClearCommand extends Command.signature(`cache:clear
  {store? : The store to clear, the default one unless named}`) {
  override readonly description = "Forget everything in the cache";

  async handle() {
    const name = this.argument("store") ?? undefined;

    await this.app.make(CacheManager).store(name).flush();
    this.info(`Cleared the cache${name === undefined ? "" : `'s ${name} store`}.`);

    return 0;
  }
}
