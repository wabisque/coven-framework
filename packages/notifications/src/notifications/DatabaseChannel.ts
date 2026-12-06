import type { Connection } from "@coven-js/database";
import { Str } from "@coven-js/support";
import type { Notifiable, NotificationChannel } from "#notifications";
import type Notification from "#notifications/Notification";
import { identityOf, utcText } from "#internal/notifications";

// The "database" channel (H32), as Laravel's: what the notification's `toDatabase()` (or `toArray()`) gives, as JSON in the notifications
// table — an id of its own, its class's name, its notifiable's class's name and id, unread — for the notifiable to read.
export default class DatabaseChannel implements NotificationChannel {
  private readonly connection: Connection;
  private readonly table: string;

  constructor(connection: Connection, table: string) {
    this.connection = connection;
    this.table = table;
  }

  async send(notifiable: Notifiable, notification: Notification): Promise<void> {
    const data = notification.toDatabase?.(notifiable) ?? notification.toArray?.(notifiable);

    if(data === undefined)
      throw new Error(`${notification.constructor.name} goes by the database, but has no toDatabase() to say what's kept.`);

    const { type, id } = identityOf(notifiable);
    const now = utcText(new Date());

    await this.connection.table(this.table).insert({
      id: notification.id ?? Str.orderedUuid(),
      type: notification.constructor.name,
      notifiable_type: type,
      notifiable_id: id,
      data: JSON.stringify(data),
      read_at: null,
      created_at: now,
      updated_at: now,
    });
  }
}
