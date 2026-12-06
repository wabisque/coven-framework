// What TypeScript makes of notifications (H32): a notification names its channels and says what it reads as on each; a notifiable has
// an id, and an email for mail. Checked by `tsc -p packages/notifications/tests`, never run.
import { MailMessage } from "@coven-js/mail";
import { Notification, Notifications } from "@coven-js/notifications";
import type { Notifiable } from "@coven-js/notifications";

class InvitationAccepted extends Notification {
  readonly user: string;

  constructor(user: string) {
    super();
    this.user = user;
  }

  via(): string[] {
    return ["mail", "database"];
  }

  toMail(_notifiable: Notifiable) {
    return new MailMessage().subject(`${this.user} joined`).line("They accepted.");
  }

  toDatabase() {
    return { message: `${this.user} accepted your invitation.` };
  }
}

class Person {
  readonly id = 7;
  readonly email = "ama@mensah.test";
}

export async function notifications() {
  await Notifications.send(new Person(), new InvitationAccepted("Ivy"));
  await Notifications.send([new Person(), new Person()], new InvitationAccepted("Ivy"));
  const { notifications: kept, unread } = await Notifications.for(new Person()).list({ unread: true });
  const message: unknown = kept[0]?.data["message"];

  // @ts-expect-error: a notification is a Notification, not a message.
  await Notifications.send(new Person(), "Ivy accepted");

  const fake = Notifications.fake();
  fake.assertSentTo(new Person(), InvitationAccepted, (notification, channels) => notification.user == "Ivy" && channels.includes("mail"));

  return [message, unread];
}
