import type { Application } from "@coven-js/foundation";
import { BroadcastManager } from "@coven-js/broadcasting";
import type { Notifiable, NotificationChannel } from "#notifications";
import type Notification from "#notifications/Notification";
import { identityOf } from "#internal/notifications";

// The "broadcast" channel (H38), as Laravel's: the notification, pushed to its notifiable's private channel (`private-user.7`: its class's name, lowercased, and its id,
// or the channels `broadcastOn()` names) as the event `notification`, carrying its id, its class's name and what `toBroadcast()` (`toDatabase()` or `toArray()`)
// gives — so a browser listening there learns of it at once. Queued for a worker, as mail is, unless the notification says it isn't (`queued`).
export default class BroadcastChannel implements NotificationChannel {
  private readonly app: Application;

  constructor(app: Application) {
    this.app = app;
  }

  async send(notifiable: Notifiable, notification: Notification): Promise<void> {
    const data = notification.toBroadcast?.(notifiable) ?? notification.toDatabase?.(notifiable) ?? notification.toArray?.(notifiable);

    if(data === undefined)
      throw new Error(`${notification.constructor.name} goes by broadcast, but has no toBroadcast() to say what's pushed.`);

    const { type, id } = identityOf(notifiable);
    const channels = notification.broadcastOn?.(notifiable) ?? [`private-${type.toLowerCase()}.${id}`];
    const broadcasting = this.app.make(BroadcastManager);
    const payload = { ...data, id: notification.id, type: notification.constructor.name };

    if(notification.queued)
      await broadcasting.queue(channels, "notification", payload);
    else
      await broadcasting.broadcast(channels, "notification", payload);
  }
}
