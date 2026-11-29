import { AssertionError } from "node:assert";
import type { Application } from "@hex-js/foundation";
import type { Notifiable, NotificationsConfig } from "#notifications";
import type Notification from "#notifications/Notification";
import NotificationManager from "#notifications/NotificationManager";
import { identityOf } from "#internal/notifications";

type NotificationClass<TNotification extends Notification> = abstract new (...args: never[]) => TNotification;

// What Notifications.fake() puts in the app's NotificationManager's place (H32), as Laravel's: notifications are kept, with the channels they
// would have gone by, and not sent, and the assertions say what was — each a node:assert AssertionError when it wasn't.
export default class NotificationFake extends NotificationManager {
  readonly notifications: { notifiable: Notifiable; notification: Notification; channels: readonly string[] }[] = [];

  constructor(app: Application, config: NotificationsConfig) {
    super(app, config);
  }

  override async send(notifiables: Notifiable | readonly Notifiable[], notification: Notification): Promise<void> {
    for(const notifiable of Array.isArray(notifiables) ? notifiables as readonly Notifiable[] : [notifiables as Notifiable])
      this.notifications.push({ notifiable, notification, channels: notification.via(notifiable) });
  }

  // The notifications of a class sent to a notifiable, or to anyone, and that the check holds of, if one's given.
  sent<TNotification extends Notification>(type: NotificationClass<TNotification>, to?: Notifiable, check: (notification: TNotification, channels: readonly string[]) => boolean = () => true): TNotification[] {
    return this.notifications.flatMap((each) => each.notification instanceof type && (to === undefined || same(each.notifiable, to)) && check(each.notification, each.channels) ? [each.notification] : []);
  }

  assertSentTo<TNotification extends Notification>(to: Notifiable, type: NotificationClass<TNotification>, check?: (notification: TNotification, channels: readonly string[]) => boolean): this {
    if(!this.sent(type, to, check).length)
      throw new AssertionError({ message: `Expected ${type.name} to be sent to ${to.constructor.name} ${String(to.id)}${check ? " as checked" : ""}; it wasn't.` });

    return this;
  }

  assertSentTimes<TNotification extends Notification>(type: NotificationClass<TNotification>, times: number): this {
    const count = this.sent(type).length;

    if(count != times)
      throw new AssertionError({ message: `Expected ${type.name} to be sent ${times} times; it was ${count}.` });

    return this;
  }

  assertNotSentTo<TNotification extends Notification>(to: Notifiable, type: NotificationClass<TNotification>, check?: (notification: TNotification, channels: readonly string[]) => boolean): this {
    if(this.sent(type, to, check).length)
      throw new AssertionError({ message: `Expected ${type.name} not to be sent to ${to.constructor.name} ${String(to.id)}${check ? " as checked" : ""}; it was.` });

    return this;
  }

  assertNothingSent(): this {
    if(this.notifications.length)
      throw new AssertionError({ message: `Expected nothing to be sent; ${this.notifications.length} notifications were.` });

    return this;
  }
}

// The same notifiable: the one object, or one of its class and id.
function same(first: Notifiable, second: Notifiable): boolean {
  if(first === second)
    return true;

  const one = identityOf(first);
  const other = identityOf(second);

  return one.type == other.type && one.id == other.id;
}
