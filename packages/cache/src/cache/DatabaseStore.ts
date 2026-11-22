import type { Connection } from "@hex-js/database";
import type { CacheStore } from "#cache";
import { now, numberOf } from "#internal/cache";

// When a value kept for good expires, in the table's `expiration` column: the end of year 9999.
const FOREVER = 253402300799;

// Values kept in a table (the "database" driver, H18), as Laravel's DatabaseStore: `key`, `value` (JSON) and
// `expiration` (seconds since 1970), as `make:cache-table` makes it. A value expired reads as none, and is
// deleted as it's read.
export default class DatabaseStore implements CacheStore {
  private readonly connection: Connection;
  private readonly table: string;

  constructor(connection: Connection, table: string) {
    this.connection = connection;
    this.table = table;
  }

  async get(key: string): Promise<string | null> {
    const row = await this.query().where("key", key).first();

    if(!row || typeof row.value != "string")
      return null;

    if(typeof row.expiration != "number" || row.expiration <= now()) {
      await this.forget(key);

      return null;
    }

    return row.value;
  }

  async put(key: string, value: string, expiresAt: number | null): Promise<void> {
    await this.query().upsert({ key, value, expiration: expiresAt ?? FOREVER });
  }

  // An expired value under the key deleted first, then the row inserted unless there's one: one statement
  // decides, so of two at once, only one adds.
  async add(key: string, value: string, expiresAt: number | null): Promise<boolean> {
    await this.query().where("key", key).where("expiration", "<=", now()).delete();

    return await this.query().insertOrIgnore({ key, value, expiration: expiresAt ?? FOREVER }) == 1;
  }

  // The row made first if there's none (locking a row that isn't there would lock the gap around it, and two
  // increments at once would deadlock), then, in a transaction, locked as it's read, so two at once both count.
  async increment(key: string, by: number): Promise<number> {
    await this.query().insertOrIgnore({ key, value: "0", expiration: FOREVER });

    return this.connection.transaction(async () => {
      const row = await this.query().where("key", key).lockForUpdate().first();
      const live = typeof row?.value == "string" && typeof row.expiration == "number" && row.expiration > now();
      const next = (live && typeof row?.value == "string" ? numberOf(key, row.value) : 0) + by;

      await this.query().where("key", key).update(live ? { value: String(next) } : { value: String(next), expiration: FOREVER });

      return next;
    }, 3);
  }

  async forget(key: string): Promise<boolean> {
    return await this.query().where("key", key).delete() > 0;
  }

  async flush(): Promise<void> {
    await this.query().delete();
  }

  private query() {
    return this.connection.table(this.table);
  }
}
