// The application (H1): a container its service providers fill, registered then booted in order, once; and
// what it runs when it stops.
import { check } from "@coven-js/suite/check";

const { Container } = await import("@coven-js/container");
const { Application, ServiceProvider } = await import("@coven-js/foundation");

const steps = [];

class Transport {}
class Mailer {
  constructor(transport) {
    this.transport = transport;
  }
}

class MailProvider extends ServiceProvider {
  register() {
    steps.push("register mail");
    // Transport is another provider's, registered after this one: a factory only asks for it when it's made.
    this.app.singleton(Mailer, app => new Mailer(app.make(Transport)));
  }

  async boot() {
    await new Promise(resolve => setTimeout(resolve, 5));
    steps.push("boot mail");
  }
}

class TransportProvider extends ServiceProvider {
  register() {
    steps.push("register transport");
    this.app.singleton(Transport, () => new Transport());
  }

  boot() {
    steps.push(`boot transport, the mailer ${this.app.make(Mailer).transport instanceof Transport ? "ready" : "not ready"}`);
  }
}

class Quiet extends ServiceProvider {}

const app = new Application({ basePath: "/srv/ledger", providers: [MailProvider, TransportProvider] });

check("the app is a container, bound to Application and Container", app instanceof Container && app.make(Application) === app && app.make(Container) === app);
check("its base path, as given; the working directory otherwise", app.basePath == "/srv/ledger" && new Application().basePath == process.cwd());
check("providers registered as they're given, each binding what it provides", steps.join(" | ") == "register mail | register transport", steps.join(" | "));

const quiet = app.register(Quiet);
check("register(): a provider later, given back; one with neither register() nor boot()", quiet instanceof Quiet);
check("…one already registered is given back as it is, not registered twice", app.register(MailProvider) === app.register(MailProvider) && steps.filter(step => step == "register mail").length == 1);

check("not booted until boot() has finished", !app.booted);
const booting = app.boot();
check("boot() again gives the same promise: the providers boot once", app.boot() === booting);
await booting;
check("…in the order registered, each after the last, with every binding there", steps.join(" | ") == "register mail | register transport | boot mail | boot transport, the mailer ready", steps.join(" | "));
check("…and then it's booted", app.booted);

let error = null;
try {
  app.register(class Late extends ServiceProvider {});
} catch(caught) {
  error = caught;
}
check("a provider can't be registered once the app has started booting: it would miss its boot", error?.message == "Late can't be registered: the app has already started booting.", error?.message);

// ---------- Stopping ----------
const stopped = [];
app.terminating(async () => {
  await new Promise(resolve => setTimeout(resolve, 5));
  stopped.push("connections closed");
});
app.terminating(() => stopped.push("logs flushed"));
await app.terminate();
check("terminate(): what's to run when the app stops, in the order asked, each after the last", stopped.join(" | ") == "connections closed | logs flushed", stopped.join(" | "));

// ---------- A failing boot ----------
class Broken extends ServiceProvider {
  boot() {
    throw new Error("no database");
  }
}
const broken = new Application({ providers: [Broken] });
error = await broken.boot().then(() => null, caught => caught);
check("a provider's failing boot fails boot(), and the app isn't booted", error?.message == "no database" && !broken.booted);
