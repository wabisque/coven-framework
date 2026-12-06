import type { Connection } from "@coven-js/database";
import { DB } from "@coven-js/database";
import type { PushedJob, QueueDriver, ReservedJob } from "#queue";
import { now } from "#internal/queue";

// Jobs kept in a table (the "database" driver, H28), as Laravel's: `queue`, `payload`, `attempts`, `reserved_at` (when a
// worker took it), `available_at` and `created_at` (seconds since 1970), as `make:queue-table` makes it. A job is taken by
// one update that only holds if no one else has — so of two workers at once, only one gets it — and one taken longer ago
// than `retryAfter` seconds (its worker died) is ready again.
export default class DatabaseQueue implements QueueDriver {
  private readonly connection: Connection;
  private readonly table: string;
  private readonly retryAfter: number;

  constructor(connection: Connection, table: string, retryAfter: number) {
    this.connection = connection;
    this.table = table;
    this.retryAfter = retryAfter;
  }

  async push({ payload, queue, availableAt }: PushedJob): Promise<void> {
    await this.query().insert({ queue, payload, attempts: 0, reserved_at: null, available_at: availableAt, created_at: now() });
  }

  async pop(queues: readonly string[]): Promise<ReservedJob | null> {
    for(const queue of queues) {
      // Another worker may take the one found first, so try again with the next, a few times over.
      for(let tries = 0; tries < 5; tries++) {
        const row = await this.ready(queue).orderBy("id").first();

        if(!row || typeof row.id != "number" || typeof row.payload != "string" || typeof row.attempts != "number")
          break;

        const { id, payload, attempts } = row;
        const taken = await this.ready(queue).where("id", id).where("attempts", attempts).update({ reserved_at: now(), attempts: DB.raw("attempts + 1") });

        if(taken == 1) {
          return {
            id,
            queue,
            payload,
            attempts: attempts + 1,
            delete: async () => {
              await this.query().where("id", id).delete();
            },
            release: async (delay) => {
              await this.query().where("id", id).update({ reserved_at: null, available_at: now() + delay });
            },
          };
        }
      }
    }

    return null;
  }

  async size(queue: string): Promise<number> {
    return this.query().where("queue", queue).count();
  }

  private query() {
    return this.connection.table(this.table);
  }

  // The jobs of a queue ready to be taken: available, and not taken, or taken so long ago it's been given up.
  private ready(queue: string) {
    const stale = now() - this.retryAfter;

    return this.query().where("queue", queue).where("available_at", "<=", now()).where((group) => {
      group.whereNull("reserved_at").orWhere("reserved_at", "<=", stale);
    });
  }
}
