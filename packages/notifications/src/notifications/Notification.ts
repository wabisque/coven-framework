import type { Mailable, MailMessage } from "@coven-js/mail";
import type { Notifiable } from "#notifications";

// A notification (H32), as Laravel's: something to tell someone, by the channels it names. It's written as a class with what it needs
// as its own properties, and says how it reads on each channel —
//
//   export default class InvitationAccepted extends Notification {
//     readonly user: string;
//
//     constructor(user: string) {
//       super();
//       this.user = user;
//     }
//
//     via() { return ["mail", "database"]; }
//     toMail() { return new MailMessage().subject(`${this.user} joined`).line(`${this.user} accepted your invitation.`); }
//     toDatabase() { return { message: `${this.user} accepted your invitation.` }; }
//   }
//
//   await Notifications.send(inviter, new InvitationAccepted("Ivy"));
//
// `mail` builds `toMail()` when it's sent and queues the finished mail for a worker (H28), unless `queued` is false; `database` keeps what
// `toDatabase()` (or `toArray()`) gives, JSON, for its notifiable to read, at once; `broadcast` (H38) pushes what `toBroadcast()` gives to the
// notifiable's private channel, queued like mail. Each is asked what it says when the notification is sent, not when a worker runs, so it says
// what was true then.
export default abstract class Notification {
  // Whether mail goes through the queue, for a worker to send. A notification that must be mailed before the request ends says false.
  queued = true;
  // Seconds to wait before a queued mail may be sent.
  delay = 0;
  // What names it to its notifiable: an ordered UUID (H37), made when it's sent — new for each notifiable it goes to — so the database keeps it
  // under it and any other channel can say which it is. Null until it's sent.
  id: string | null = null;

  // The channels it goes by to a notifiable: `mail`, `database`, `broadcast`, or ones added with `Notifications.extend()`.
  abstract via(notifiable: Notifiable): readonly string[];

  // What it says by mail: a Mailable, or a MailMessage written there.
  toMail?(notifiable: Notifiable): Mailable | MailMessage;

  // What it says in the database, for the notifiable to read: JSON, so plain values.
  toDatabase?(notifiable: Notifiable): Record<string, unknown>;

  // What it says to a browser by `broadcast` (H38): JSON, pushed to the notifiable's private channel as the event `notification`; `toDatabase()` or `toArray()` if it's not there.
  toBroadcast?(notifiable: Notifiable): Record<string, unknown>;

  // The channels it's broadcast to, if not the notifiable's own (`private-user.7`).
  broadcastOn?(notifiable: Notifiable): readonly string[];

  // What it says in the database when `toDatabase()` isn't there, as Laravel's.
  toArray?(notifiable: Notifiable): Record<string, unknown>;
}
