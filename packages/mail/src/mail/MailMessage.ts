import type { AddressLike } from "#mail";
import Mailable from "#mail/Mailable";

// A mail written where it's wanted, as Laravel's MailMessage is — in a notification's `toMail()` (H32), where a class of its own
// would be more than the mail is:
//
//   return new MailMessage().subject("Ivy accepted your invitation").greeting("Hello Ama,").line("Ivy Invitee joined Mensah & Sons.").action("See members", url);
//
// It's a Mailable whose builders are public and remembered, to say again each time it's rendered.
export default class MailMessage extends Mailable {
  private readonly steps: (() => void)[] = [];

  build(): void {
    for(const step of this.steps)
      step();
  }

  override subject(subject: string): this {
    this.steps.push(() => super.subject(subject));

    return this;
  }

  override greeting(greeting: string): this {
    this.steps.push(() => super.greeting(greeting));

    return this;
  }

  override line(line: string): this {
    this.steps.push(() => super.line(line));

    return this;
  }

  override action(text: string, url: string): this {
    this.steps.push(() => super.action(text, url));

    return this;
  }

  override salutation(salutation: string): this {
    this.steps.push(() => super.salutation(salutation));

    return this;
  }

  override text(text: string): this {
    this.steps.push(() => super.text(text));

    return this;
  }

  override view(name: string, data: Readonly<Record<string, unknown>> = {}): this {
    this.steps.push(() => super.view(name, data));

    return this;
  }

  override textView(name: string, data: Readonly<Record<string, unknown>> = {}): this {
    this.steps.push(() => super.textView(name, data));

    return this;
  }

  override html(html: string): this {
    this.steps.push(() => super.html(html));

    return this;
  }

  override from(address: AddressLike): this {
    this.steps.push(() => super.from(address));

    return this;
  }

  override replyTo(address: AddressLike): this {
    this.steps.push(() => super.replyTo(address));

    return this;
  }

  override attach(path: string, options: { readonly as?: string; readonly mime?: string } = {}): this {
    this.steps.push(() => super.attach(path, options));

    return this;
  }

  override attachData(data: string | Uint8Array, name: string, options: { readonly mime?: string } = {}): this {
    this.steps.push(() => super.attachData(data, name, options));

    return this;
  }
}
