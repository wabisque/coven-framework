# @coven-js/notifications

Notifications, as Laravel's `illuminate/notifications`. Apps install [`@coven-js/coven`](../coven/README.md), which includes this
package.

```ts
export default class InviteeJoined extends Notification {
  via() { return ["mail", "database"]; }
  toMail() { return new MailMessage().subject("Ivy joined").line("Ivy accepted your invitation."); }
  toDatabase() { return { message: "Ivy accepted your invitation." }; }
}

await Notifications.send(user, new InviteeJoined());
const { notifications, unread } = await Notifications.for(user).list();
```

- Channels `mail` (queued for a worker, unless the notification says not), `database` (kept for the notifiable to read, mark read and delete)
  and `broadcast` (pushed to the notifiable's private channel, `private-user.7`, as the event `notification`); `Notifications.extend()` adds more.
- `Notifications.fake()` keeps what's sent, and asserts on it: `assertSentTo(user, InviteeJoined, (notification, channels) => …)`.

See [Notifications](../coven/README.md#notifications) for more.
