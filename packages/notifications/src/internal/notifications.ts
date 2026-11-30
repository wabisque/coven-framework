import type { Application } from "@coven-js/foundation";
import type { Notifiable, NotificationsConfig, StoredNotification } from "#notifications";
import type Notification from "#notifications/Notification";

let facadeApp: Application | null = null;

// The app the Notifications facade sends through: the one that last registered NotificationServiceProvider.
export function setNotificationsApplication(app: Application) {
  facadeApp = app;
}

export function notificationsApplication() {
  if(!facadeApp)
    throw new Error("Notifications has no app to send through: register NotificationServiceProvider with the app first.");

  return facadeApp;
}

// What a notifiable is kept under: its class's name and its id.
export function identityOf(notifiable: Notifiable): { type: string; id: number | string } {
  const { id } = notifiable;

  if(typeof id != "number" && typeof id != "string")
    throw new Error(`${notifiable.constructor.name} has no id to keep a notification under: it needs an id, a number or text.`);

  return { type: notifiable.constructor.name, id };
}

// A moment as the table keeps it: UTC, to the millisecond.
export function utcText(date: Date): string {
  return date.toISOString().slice(0, 23).replace("T", " ");
}

// A moment read back: a Date the driver made of it, or the text it's kept as (UTC), or none.
export function dateOf(value: unknown): Date | null {
  if(value instanceof Date)
    return value;

  if(typeof value == "string" && value)
    return new Date(`${value.replace(" ", "T")}${/Z|[+-]\d\d:?\d\d$/.test(value) ? "" : "Z"}`);

  return null;
}

// The notifications configuration, checked; with none, a `notifications` table on the default connection.
export function notificationsConfigOf(value: unknown): NotificationsConfig {
  const config = value === undefined ? {} : value;

  if(typeof config != "object" || config === null || Array.isArray(config))
    throw new Error("The notifications configuration must be an object: config/notifications.ts's default export.");

  const { table = "notifications", connection = null } = config as Record<string, unknown>;

  if(typeof table != "string" || !table)
    throw new Error("The notifications configuration's table must be the table's name.");

  if(connection !== null && connection !== "" && typeof connection != "string")
    throw new Error("The notifications configuration's connection must be a database connection's name, or null for the default one.");

  return { table, connection: connection || null };
}

// What the migration makes: Laravel's notifications table, its id a UUID, its data JSON text, its times to the millisecond.
export const STUB = `import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("notifications", (table) => {
      table.uuid("id").primary();
      table.string("type");
      table.string("notifiable_type");
      table.unsignedBigInteger("notifiable_id");
      table.text("data");
      table.timestamp("read_at", 3).nullable();
      table.timestamp("created_at", 3);
      table.timestamp("updated_at", 3);
      table.index(["notifiable_type", "notifiable_id"]);
    });
  }

  async down() {
    await Schema.dropIfExists("notifications");
  }
}
`;

export type NotificationClass<TNotification extends Notification> = abstract new (...args: never[]) => TNotification;

// The same notifiable: the one object, or one of its class and id.
export function same(first: Notifiable, second: Notifiable): boolean {
  if(first === second)
    return true;

  const one = identityOf(first);
  const other = identityOf(second);

  return one.type == other.type && one.id == other.id;
}

export function storedOf(row: Record<string, unknown>): StoredNotification | null {
  const { id, type, data, read_at: readAt, created_at: createdAt } = row;
  const created = dateOf(createdAt);

  if(typeof id != "string" || typeof type != "string" || created === null)
    return null;

  const parsed: unknown = typeof data == "string" ? JSON.parse(data) : data;

  return { id, type, data: typeof parsed == "object" && parsed !== null && !Array.isArray(parsed) ? Object.fromEntries(Object.entries(parsed)) : {}, readAt: dateOf(readAt), createdAt: created };
}
