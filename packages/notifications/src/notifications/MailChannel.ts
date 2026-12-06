import { Mail } from "@coven-js/mail";
import type { Notifiable, NotificationChannel } from "#notifications";
import type Notification from "#notifications/Notification";

// The "mail" channel (H32): the notification's `toMail()`, to the notifiable's email — `routeNotificationForMail()` if it has one — queued
// for a worker unless the notification says it isn't (`queued`), after its `delay`.
export default class MailChannel implements NotificationChannel {
  async send(notifiable: Notifiable, notification: Notification): Promise<void> {
    if(!notification.toMail)
      throw new Error(`${notification.constructor.name} goes by mail, but has no toMail() to say what the mail is.`);

    const routed = notifiable.routeNotificationForMail?.();
    const address = routed || (typeof notifiable.email == "string" ? notifiable.email : null);

    if(!address)
      throw new Error(`${notifiable.constructor.name} has no email to send a ${notification.constructor.name} to: give it an email, or a routeNotificationForMail().`);

    const to = { email: address, name: !routed && typeof notifiable.name == "string" ? notifiable.name : null };
    const mail = notification.toMail(notifiable);

    if(notification.queued)
      await Mail.to(to).queue(mail, notification.delay);
    else
      await Mail.to(to).send(mail);
  }
}
