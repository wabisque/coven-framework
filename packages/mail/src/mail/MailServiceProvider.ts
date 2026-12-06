import { Config } from "@coven-js/config";
import { ServiceProvider } from "@coven-js/foundation";
import { registerJobs } from "@coven-js/queue";
import MailManager from "#mail/MailManager";
import SendQueuedMessage from "#mail/SendQueuedMessage";
import { mailConfigOf, setMailApplication } from "#internal/mail";

// An app's mail (H21): the MailManager, made once from `config("mail")` (a "log" mailer unless it says
// otherwise), its layout headed by `config("app.name")`; the Mail facade pointed at the app.
export default class MailServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(MailManager, () => {
      const name = app.make(Config).get("app.name");

      return new MailManager(mailConfigOf(app.make(Config).get("mail")), typeof name == "string" && name ? name : "Coven");
    });
    setMailApplication(app);
    registerJobs(app, [SendQueuedMessage]);
  }
}
