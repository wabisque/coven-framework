import { DatabaseManager } from "@coven-js/database";
import type { Application } from "@coven-js/foundation";
import type { CacheConfig } from "#cache";
import ArrayStore from "#cache/ArrayStore";
import CacheRepository from "#cache/CacheRepository";
import DatabaseStore from "#cache/DatabaseStore";

// An app's cache stores (H18), as Laravel's CacheManager: each made when it's first asked for, from its
// configuration, and kept. `store()` is the default one.
export default class CacheManager {
  readonly config: CacheConfig;
  private readonly app: Application;
  private readonly stores = new Map<string, CacheRepository>();

  constructor(app: Application, config: CacheConfig) {
    this.app = app;
    this.config = config;
  }

  store(name: string = this.config.default): CacheRepository {
    const made = this.stores.get(name);

    if(made)
      return made;

    const settings = this.config.stores[name];

    if(!settings)
      throw new Error(`There's no cache store named ${name}: the configuration has ${Object.keys(this.config.stores).join(", ")}.`);

    const store = settings.driver == "array"
      ? new ArrayStore()
      : new DatabaseStore(this.app.make(DatabaseManager).connection(settings.connection ?? undefined), settings.table);
    const repository = new CacheRepository(store, this.config.prefix);

    this.stores.set(name, repository);

    return repository;
  }
}
