export { default as BroadcastChannel } from "#notifications/BroadcastChannel";
export { default as DatabaseChannel } from "#notifications/DatabaseChannel";
export { default as MailChannel } from "#notifications/MailChannel";
export { default as Notification } from "#notifications/Notification";
export { default as NotificationFake } from "#notifications/NotificationFake";
export { default as NotificationInbox } from "#notifications/NotificationInbox";
export { default as NotificationManager } from "#notifications/NotificationManager";
export { default as Notifications } from "#notifications/Notifications";
export { default as NotificationServiceProvider } from "#notifications/NotificationServiceProvider";

// Who a notification is for (H32): anything that has an `id` — a user, an organisation — and, to be mailed, an `email` (and a `name` to
// address it by), or a `routeNotificationForMail()` saying where its mail goes instead. What it's kept under is its class's name and its id.
export interface Notifiable {
  readonly id?: unknown;
  readonly email?: unknown;
  readonly name?: unknown;
  routeNotificationForMail?(): string | undefined | null;
}

// A way a notification is delivered, by name in a notification's `via()`: `mail`, `database` and `broadcast` are Coven's; `extend()` adds more.
export interface NotificationChannel {
  send(notifiable: Notifiable, notification: import("#notifications/Notification").default): Promise<void>;
}

// A notification as it's kept for its notifiable to read (the "database" channel): what it was, what it said — the JSON its
// `toDatabase()` gave — and whether and when it was read.
export interface StoredNotification {
  readonly id: string;
  readonly type: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly readAt: Date | null;
  readonly createdAt: Date;
}

// Where notifications are kept, as `config/notifications.ts` gives it: the table and the database connection (the default one if null).
export interface NotificationsConfig {
  table: string;
  connection: string | null;
}
