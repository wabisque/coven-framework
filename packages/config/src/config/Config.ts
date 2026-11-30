import type { ConfigKey, ConfigValue, CovenConfig } from "#config";
import { dataGet, dataSet } from "#internal/config";

// The app's configuration (H6), as Laravel's config repository: what its config files export, by name
// (`config/database.ts` is `database`), read by dot paths — `get("database.connections.mysql.host")` — typed
// by CovenConfig. The app binds it in its container at boot; config() reads the one the app booted last.
export default class Config {
  private readonly items: Record<string, unknown>;

  constructor(items: Readonly<Record<string, unknown>> = {}) {
    this.items = { ...items };
  }

  // What's at a dot path, or the fallback where there's nothing (undefined).
  get<TKey extends ConfigKey>(key: TKey): ConfigValue<TKey>;
  get<TKey extends ConfigKey, TFallback>(key: TKey, fallback: TFallback): Exclude<ConfigValue<TKey>, undefined> | TFallback;
  get(key: string, fallback?: unknown): unknown {
    const value = dataGet(this.items, key);

    return value === undefined ? fallback : value;
  }

  has(key: ConfigKey): boolean {
    return dataGet(this.items, key) !== undefined;
  }

  // Sets what's at a dot path, making the objects on the way: for a test, or a provider adjusting the
  // configuration as the app boots.
  set<TKey extends ConfigKey>(key: TKey, value: ConfigValue<TKey>) {
    dataSet(this.items, key, value);
  }

  // Everything, as CovenConfig says it is.
  all(): Readonly<CovenConfig> {
    return this.items;
  }
}
