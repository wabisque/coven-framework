# @coven-js/mail

Mail, as Laravel's `illuminate/mail`. Apps install [`@coven-js/coven`](../coven/README.md), which includes this
package.

```ts
export default class ResetPasswordMail extends Mailable {
  readonly url: string;

  constructor(url: string) {
    super();
    this.url = url;
  }

  build() {
    this.subject("Reset your password")
      .line("You asked to reset your password.")
      .action("Reset password", this.url)
      .line("If you didn't, you needn't do anything.");
  }
}

await Mail.to(user).send(new ResetPasswordMail(url));
```

- A Mailable's lines are laid out as text and as HTML, with a button; `text()` and `html()` give bodies of its own.
- Transports: `log` (written out, for development), `array` (kept) and `smtp` (sent to a mail server: TLS or STARTTLS, `PLAIN` or `LOGIN`).
- `attach(path)` and `attachData(bytes, name)` send files with it, up to 10 MiB in all (see [Files with a mail](../coven/README.md#files-with-a-mail)).
- `Mail.to(user).queue(mail)` builds the mail now and has a worker send it (see [Queues](../coven/README.md#queues)).
- `Mail.fake()` keeps what's sent, and asserts on it: `assertSent(ResetPasswordMail, (mail) => …)`.

See [Mail](../coven/README.md#mail) for more.
