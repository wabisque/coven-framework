import type { Application } from "@hex-js/foundation";
import type { Notifiable, NotificationsConfig } from "#notifications";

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
