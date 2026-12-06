import type { Connection } from "@coven-js/database";
import type { SessionHandler, SessionMeta } from "#session";
import { now, storedIdOf } from "#internal/session";

// Sessions kept in a table (the "database" driver, H16), as Laravel's DatabaseSessionHandler: `id`, `user_id`,
// `ip_address`, `user_agent`, `payload` and `last_activity` (seconds since 1970), as `make:session-table`
// makes it. A session unused for longer than its lifetime reads as none, and gc() deletes it. The `id` kept is the SHA-256 of the session's (H56), so
// reading the table doesn't give a cookie to use.
export default class DatabaseSessionHandler implements SessionHandler {
  private readonly connection: Connection;
  private readonly table: string;
  private readonly lifetime: number;

  // `lifetime`: the minutes a session lasts unused.
  constructor(connection: Connection, table: string, lifetime: number) {
    this.connection = connection;
    this.table = table;
    this.lifetime = lifetime;
  }

  async read(id: string): Promise<string | null> {
    const row = await this.connection.table(this.table).where("id", storedIdOf(id)).first();
    const payload = row?.payload;
    const lastActivity = row?.last_activity;

    if(typeof payload != "string" || typeof lastActivity != "number" || lastActivity <= now() - this.lifetime * 60)
      return null;

    return payload;
  }

  async write(id: string, payload: string, meta: SessionMeta): Promise<void> {
    await this.connection.table(this.table).upsert({
      id: storedIdOf(id),
      user_id: meta.userId,
      ip_address: meta.ipAddress,
      user_agent: meta.userAgent?.slice(0, 500) ?? null,
      payload,
      last_activity: now(),
    });
  }

  async destroy(id: string): Promise<void> {
    await this.connection.table(this.table).where("id", storedIdOf(id)).delete();
  }

  async destroyForUser(userId: number | string, except?: string): Promise<void> {
    const query = this.connection.table(this.table).where("user_id", userId);

    if(except !== undefined)
      query.where("id", "<>", storedIdOf(except));

    await query.delete();
  }

  async gc(lifetime: number): Promise<void> {
    await this.connection.table(this.table).where("last_activity", "<=", now() - lifetime).delete();
  }
}

