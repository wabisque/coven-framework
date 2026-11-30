import { Config } from "@coven-js/config";
import type { Notifiable, NotificationChannel } from "#notifications";
import type Notification from "#notifications/Notification";
import NotificationFake from "#notifications/NotificationFake";
import type NotificationInbox from "#notifications/NotificationInbox";
import NotificationManager from "#notifications/NotificationManager";
import { notificationsApplication, notificationsConfigOf } from "#internal/notifications";

// The Notifications facade (H32), as Laravel's `Notification`: the manager of the app that last registered NotificationServiceProvider —
// `await Notifications.send(user, new InvitationAccepted("Ivy"))`, `Notifications.for(user).list()` to read a user's — and
// `Notifications.fake()`, for a test.
export default class Notifications {
  static send(notifiables: Notifiable | readonly Notifiable[], notification: Notification): Promise<void> {
    return notificationsApplication().make(NotificationManager).send(notifiables, notification);
  }

  // A notifiable's notifications in the database.
  static for(notifiable: Notifiable): NotificationInbox {
    return notificationsApplication().make(NotificationManager).inbox(notifiable);
  }

  static extend(name: string, channel: NotificationChannel): NotificationManager {
    return notificationsApplication().make(NotificationManager).extend(name, channel);
  }

  // Keeps what the app sends from now on instead of sending it, and gives what keeps it, to assert on.
  static fake(): NotificationFake {
    const app = notificationsApplication();
    const fake = new NotificationFake(app, notificationsConfigOf(app.make(Config).get("notifications")));

    app.instance(NotificationManager, fake);

    return fake;
  }
}
