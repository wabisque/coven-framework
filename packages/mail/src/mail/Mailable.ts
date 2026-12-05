import type { Address, AddressLike, MailAttachment, MailContent } from "#mail";
import { View } from "@coven-js/view";
import { addressOf, attachmentOf, attachmentsOf, emptyContent, htmlToText, renderHtml, renderText } from "#internal/mail";

// An email (H21), as Laravel's Mailable, written as its MailMessage is: build() gives its subject and its lines —
// a greeting, lines, a button, more lines, a salutation — which Coven lays out as text and HTML; or text() and
// html() give bodies of its own.
//
//   export default class ResetPasswordMail extends Mailable {
//     readonly url: string;
//
//     constructor(url: string) {
//       super();
//       this.url = url;
//     }
//
//     build() {
//       this.subject("Reset your password")
//         .line("You asked to reset your password.")
//         .action("Reset password", this.url)
//         .line("If you didn't, you needn't do anything.");
//     }
//   }
export default abstract class Mailable {
  private content: MailContent = emptyContent();
  private readonly recipients: { to: Address[]; cc: Address[]; bcc: Address[] } = { to: [], cc: [], bcc: [] };

  // Says what the mail is: its subject, and its lines or bodies.
  abstract build(): void | Promise<void>;

  // Who it's to, besides those Mail.to() names.
  to(...addresses: readonly AddressLike[]): this {
    this.recipients.to.push(...addresses.map(addressOf));

    return this;
  }

  cc(...addresses: readonly AddressLike[]): this {
    this.recipients.cc.push(...addresses.map(addressOf));

    return this;
  }

  bcc(...addresses: readonly AddressLike[]): this {
    this.recipients.bcc.push(...addresses.map(addressOf));

    return this;
  }

  // Who it's to, cc'd and bcc'd.
  addressees(): { readonly to: readonly Address[]; readonly cc: readonly Address[]; readonly bcc: readonly Address[] } {
    return this.recipients;
  }

  // Its subject, text, HTML, and who it's from and to reply to, if it says: build() run afresh.
  async render(appName = "Coven"): Promise<{ subject: string; text: string; html: string; from: Address | null; replyTo: Address | null; attachments: MailAttachment[] }> {
    this.content = emptyContent();
    await this.build();

    // A view's pages are made now, as the mail is sent: a queued mail renders in the worker, with the data it was queued with.
    if(this.content.view && this.content.html === null)
      this.content.html = await View.render(this.content.view.name, this.content.view.data);

    if(this.content.text === null && this.content.textView)
      this.content.text = await View.render(this.content.textView.name, this.content.textView.data);
    else if(this.content.text === null && this.content.view && this.content.html !== null)
      this.content.text = htmlToText(this.content.html);

    const { subject } = this.content;

    if(!subject)
      throw new Error(`${this.constructor.name} has no subject: give it one in build(), with this.subject().`);

    if(/[\r\n]/.test(subject))
      throw new Error(`${this.constructor.name}'s subject can't have a line break in it.`);

    return {
      subject,
      text: renderText(this.content, appName),
      html: renderHtml(this.content, appName),
      from: this.content.from,
      replyTo: this.content.replyTo,
      attachments: await attachmentsOf(this.content.attachments),
    };
  }

  protected subject(subject: string): this {
    this.content.subject = subject;

    return this;
  }

  // The first line, "Hello!" unless said.
  protected greeting(greeting: string): this {
    this.content.greeting = greeting;

    return this;
  }

  // A paragraph: before the button, or after it once there's one.
  protected line(line: string): this {
    (this.content.action ? this.content.outroLines : this.content.introLines).push(line);

    return this;
  }

  // The button, to a URL.
  protected action(text: string, url: string): this {
    this.content.action = { text, url };

    return this;
  }

  // The last lines, "Regards," and the app's name unless said.
  protected salutation(salutation: string): this {
    this.content.salutation = salutation;

    return this;
  }

  // A text body of its own, in place of its lines'.
  protected text(text: string): this {
    this.content.text = text;

    return this;
  }

  // The HTML body from a Mana view (H51), as Laravel's `view()`: `this.view("mail.welcome", { name })` is resources/views/mail/welcome.mana, the data its props. Its text alternative is the HTML's text, unless `textView()` gives
  // another. Mail clients drop or ignore `<style>`, so a scoped style doesn't style a mail: write what a mail needs as `style=""` on its elements.
  protected view(name: string, data: Readonly<Record<string, unknown>> = {}): this {
    this.content.view = { name, data };

    return this;
  }

  // The text body from a Mana view, in place of the HTML's text.
  protected textView(name: string, data: Readonly<Record<string, unknown>> = {}): this {
    this.content.textView = { name, data };

    return this;
  }

  // An HTML body of its own, in place of its lines' layout.
  protected html(html: string): this {
    this.content.html = html;

    return this;
  }

  protected from(address: AddressLike): this {
    this.content.from = addressOf(address);

    return this;
  }

  protected replyTo(address: AddressLike): this {
    this.content.replyTo = addressOf(address);

    return this;
  }

  // A file to send with it, as Laravel's attach(): read from its path when the mail is built, named as it is there unless `as` says,
  // its type from its extension unless `mime` says.
  protected attach(path: string, options: { readonly as?: string; readonly mime?: string } = {}): this {
    this.content.attachments.push({ path, name: options.as ?? null, type: options.mime ?? null });

    return this;
  }

  // Bytes made here, sent as a file of this name — an invoice's PDF, a report's CSV — as Laravel's attachData().
  protected attachData(data: string | Uint8Array, name: string, options: { readonly mime?: string } = {}): this {
    this.content.attachments.push(attachmentOf(name, data, options.mime ?? null));

    return this;
  }
}
