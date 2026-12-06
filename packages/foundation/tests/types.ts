// What TypeScript makes of the application's types (H1). Checked by `tsc -p packages/foundation/tests`, never
// run.
import { Container } from "@coven-js/container";
import { Application, ServiceProvider } from "@coven-js/foundation";

class Mailer {}

class MailProvider extends ServiceProvider {
  override register() {
    this.app.singleton(Mailer, () => new Mailer());
  }

  override async boot() {
    await Promise.resolve();
  }
}

const app = new Application({ basePath: "/srv/ledger", providers: [MailProvider] });

export const provider: MailProvider = app.register(MailProvider);
export const mailer: Mailer = app.make(Mailer);
export const itself: Application = app.make(Application);
export const container: Container = app.make(Container);
export const booting: Promise<void> = app.boot();

// @ts-expect-error A provider is a ServiceProvider's class.
app.register(Mailer);
// @ts-expect-error ServiceProvider itself is abstract.
app.register(ServiceProvider);
