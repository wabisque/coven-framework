import type { Connection } from "@hex-js/database";
import type { FailedJob, FailedJobStore } from "#queue";

// Failed jobs kept in a table (the "database" driver, H28), as Laravel's: `uuid`, `connection`, `queue`, `payload`, the
// `exception` (its stack and causes) and `failed_at` (seconds since 1970), as `make:queue-table` makes it.
export default class DatabaseFailedJobs implements FailedJobStore {
  private readonly connection: Connection;
  private readonly table: string;

  constructor(connection: Connection, table: string) {
    this.connection = connection;
    this.table = table;
  }

  async log(failed: Omit<FailedJob, "id">): Promise<void> {
    await this.query().insert({ uuid: failed.uuid, connection: failed.connection, queue: failed.queue, payload: failed.payload, exception: failed.exception, failed_at: failed.failedAt });
  }

  async all(): Promise<FailedJob[]> {
    return (await this.query().orderBy("id").get()).flatMap((row) => failedOf(row) ?? []);
  }

  async find(id: string): Promise<FailedJob | null> {
    const row = await (/^\d+$/.test(id) ? this.query().where("id", Number(id)) : this.query().where("uuid", id)).first();

    return row ? failedOf(row) : null;
  }

  async forget(id: string): Promise<boolean> {
    return await (/^\d+$/.test(id) ? this.query().where("id", Number(id)) : this.query().where("uuid", id)).delete() > 0;
  }

  async flush(): Promise<number> {
    return this.query().delete();
  }

  private query() {
    return this.connection.table(this.table);
  }
}

function failedOf(row: Record<string, unknown>): FailedJob | null {
  const { id, uuid, connection, queue, payload, exception, failed_at: failedAt } = row;

  if(typeof id != "number" || typeof uuid != "string" || typeof connection != "string" || typeof queue != "string" || typeof payload != "string" || typeof exception != "string" || typeof failedAt != "number")
    return null;

  return { id, uuid, connection, queue, payload, exception, failedAt };
}
