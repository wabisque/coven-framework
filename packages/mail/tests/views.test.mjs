// Mail views (H51): a Mailable's body from a Mana view — rendered as the mail is, the data its props, the HTML's text as the plain alternative unless a text view is given; queued, as the finished message; Mail.fake().
import { fileURLToPath } from "node:url";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Mail, Mailable, MailManager, MailServiceProvider } = await import("@coven-js/mail");
const { htmlToText } = await import("@coven-js/mail/internal/mail");
const { Queue, QueueManager, QueueServiceProvider, Worker } = await import("@coven-js/queue");
const { ViewServiceProvider } = await import("@coven-js/view");

class WelcomeMail extends Mailable {
  constructor(name, textual = false) {
    super();
    this.name = name;
    this.textual = textual;
  }

  build() {
    this.subject("Welcome").view("mail.welcome", { name: this.name, code: "A<1>", url: "https://ledger.test/a?x=1&y=2" });

    if(this.textual)
      this.textView("mail.welcome-text", { name: this.name });
  }
}

console.warn = () => {};

const config = {
  app: { name: "Ledger" },
  mail: { default: "array", mailers: { array: { transport: "array" } }, from: { address: "hello@ledger.test", name: "Ledger" } },
  queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: [] },
};
const basePath = fileURLToPath(new URL("./fixtures/views/", import.meta.url));
const app = new Application({ basePath, providers: [MailServiceProvider, QueueServiceProvider, ViewServiceProvider], config });
const transport = app.make(MailManager).mailer().transport;

await app.boot();
await Mail.to("ama@mensah.test").send(new WelcomeMail("Ama"));

const [sent] = transport.messages;

check("view(): the HTML is the view's, its data the props, escaped", /<h1[^>]*>Welcome, Ama!<\/h1>/.test(sent.html) && sent.html.includes("<b>A&lt;1&gt;</b>") && sent.html.includes('href="https://ledger.test/a?x=1&amp;y=2"'), sent.html);
check("…the text alternative is the HTML's text, a link with its address", sent.text == "Welcome, Ama!\n\nYour code is A<1>.\n\nOpen your account (https://ledger.test/a?x=1&y=2)\n", JSON.stringify(sent.text));

transport.flush();
await Mail.to("ama@mensah.test").send(new WelcomeMail("Kofi", true));
check("textView(): its text is the text body, in place of the HTML's", transport.messages[0].text == "Welcome, Kofi! (text view)" && transport.messages[0].html.includes("Welcome, Kofi!"), transport.messages[0].text);

transport.flush();
await Mail.to("ama@mensah.test").queue(new WelcomeMail("Esi"));
check("queue(): the view is rendered as it's queued, the message carries it", transport.messages.length == 0 && await app.make(QueueManager).connection().size("default") == 1);
await new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01 });
check("…and a worker sends it, its HTML and text as made", transport.messages[0]?.html.includes("Welcome, Esi!") && transport.messages[0].text.includes("Welcome, Esi!"), JSON.stringify(transport.messages[0]));

const fake = Mail.fake();

await Mail.to("ama@mensah.test").send(new WelcomeMail("Yaw"));
fake.assertSent(WelcomeMail, (mail, message) => message.html.includes("Welcome, Yaw!") && message.text.includes("Welcome, Yaw!"));
check("Mail.fake(): a view's mail is kept with its HTML and text", true);

check("htmlToText(): no head, style or script; breaks at paragraphs and items; entities decoded", htmlToText("<head><title>x</title><style>p{}</style></head><p>One &amp; two</p><ul><li>a</li><li>b</li></ul><script>1</script>") == "One & two\n\na\n\nb\n");
