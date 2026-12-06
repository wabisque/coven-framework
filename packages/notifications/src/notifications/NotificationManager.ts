import type { Application } from "@coven-js/foundation";
import { Str } from "@coven-js/support";
import { DatabaseManager } from "@coven-js/database";
import type { Notifiable, NotificationChannel, NotificationsConfig } from "#notifications";
import BroadcastChannel from "#notifications/BroadcastChannel";
import DatabaseChannel from "#notifications/DatabaseChannel";
import MailChannel from "#notifications/MailChannel";
import type Notification from "#notifications/Notification";
import NotificationInbox from "#notifications/NotificationInbox";

// An app's notifications (H32), as Laravel's ChannelManager: `send()` takes a notification to each of its notifiables, by each channel it
// names for them; the channels are `mail`, `database` and `broadcast`, and `extend()` adds more.
export default class NotificationManager {
  readonly config: NotificationsConfig;
  protected readonly app: Application;
  private readonly channels = new Map<string, NotificationChannel>();

  constructor(app: Application, config: NotificationsConfig) {
    this.app = app;
    this.config = config;
  }

  // Sends a notification to a notifiable, or each of several, by the channels it says. One that names a channel there isn't is an error.
  async send(notifiables: Notifiable | readonly Notifiable[], notification: Notification): Promise<void> {
    for(const notifiable of Array.isArray(notifiables) ? notifiables as readonly Notifiable[] : [notifiables as Notifiable]) {
      notification.id = Str.orderedUuid();

      for(const name of notification.via(notifiable))
        await this.channel(name).send(notifiable, notification);
    }
  }

  // A channel of your own, by the name a notification gives it: an object with a `send(notifiable, notification)`.
  extend(name: string, channel: NotificationChannel): this {
    this.channels.set(name, channel);

    return this;
  }

  channel(name: string): NotificationChannel {
    const found = this.channels.get(name);

    if(found)
      return found;

    if(name == "mail")
      return this.remember(name, new MailChannel());

    if(name == "database")
      return this.remember(name, new DatabaseChannel(this.connection(), this.config.table));

    if(name == "broadcast")
      return this.remember(name, new BroadcastChannel(this.app));

    throw new Error(`There's no notification channel named ${name}: Coven has mail, database and broadcast; add one with Notifications.extend("${name}", channel).`);
  }

  // A notifiable's notifications in the database.
  inbox(notifiable: Notifiable): NotificationInbox {
    return new NotificationInbox(this.connection(), this.config.table, notifiable);
  }

  private connection() {
    return this.app.make(DatabaseManager).connection(this.config.connection ?? undefined);
  }

  private remember(name: string, channel: NotificationChannel): NotificationChannel {
    this.channels.set(name, channel);

    return channel;
  }
}
