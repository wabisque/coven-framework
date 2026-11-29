import type { Connection } from "@hex-js/database";
import type { Notifiable, StoredNotification } from "#notifications";
import { dateOf, identityOf, utcText } from "#internal/notifications";

// A notifiable's notifications in the database (H32), as Laravel's `$user->notifications`: the newest first, the unread, how many are
// unread, marking one or all of them read, deleting one. Each is its own to read: asking for another's id is none.
export default class NotificationInbox {
  private readonly connection: Connection;
  private readonly table: string;
  private readonly type: string;
  private readonly id: number | string;

  constructor(connection: Connection, table: string, notifiable: Notifiable) {
    const { type, id } = identityOf(notifiable);

    this.connection = connection;
    this.table = table;
    this.type = type;
    this.id = id;
  }

  // A page of them, newest first, or the unread ones; with how many there are in all.
  async list(options: { page?: number; perPage?: number; unread?: boolean } = {}): Promise<{ notifications: StoredNotification[]; total: number; unread: number }> {
    const perPage = Math.max(1, options.perPage ?? 25);
    const page = Math.max(1, options.page ?? 1);
    const total = await this.query(options.unread).count();
    const rows = await this.query(options.unread).orderByDesc("created_at").orderByDesc("id").limit(perPage).offset((page - 1) * perPage).get();

    return { notifications: rows.flatMap((row) => storedOf(row) ?? []), total, unread: await this.unreadCount() };
  }

  async unreadCount(): Promise<number> {
    return this.query(true).count();
  }

  async find(id: string): Promise<StoredNotification | null> {
    const row = await this.query().where("id", id).first();

    return row ? storedOf(row) : null;
  }

  // Marks one read, if it's theirs and unread: whether it was.
  async markAsRead(id: string): Promise<boolean> {
    return await this.query(true).where("id", id).update({ read_at: utcText(new Date()), updated_at: utcText(new Date()) }) > 0;
  }

  // Marks every unread one read: how many.
  async markAllAsRead(): Promise<number> {
    return this.query(true).update({ read_at: utcText(new Date()), updated_at: utcText(new Date()) });
  }

  async delete(id: string): Promise<boolean> {
    return await this.query().where("id", id).delete() > 0;
  }

  private query(unread = false) {
    const query = this.connection.table(this.table).where("notifiable_type", this.type).where("notifiable_id", this.id);

    return unread ? query.whereNull("read_at") : query;
  }
}

function storedOf(row: Record<string, unknown>): StoredNotification | null {
  const { id, type, data, read_at: readAt, created_at: createdAt } = row;
  const created = dateOf(createdAt);

  if(typeof id != "string" || typeof type != "string" || created === null)
    return null;

  const parsed: unknown = typeof data == "string" ? JSON.parse(data) : data;

  return { id, type, data: typeof parsed == "object" && parsed !== null && !Array.isArray(parsed) ? Object.fromEntries(Object.entries(parsed)) : {}, readAt: dateOf(readAt), createdAt: created };
}
