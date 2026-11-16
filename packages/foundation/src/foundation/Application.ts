import { Container } from "@hex-js/container";
import type { ApplicationOptions, ServiceProviderClass, Terminator } from "#foundation";
import type ServiceProvider from "#foundation/ServiceProvider";

// A Hex application (H1): its container, as Laravel's is, filled by its service providers. They're
// registered as they're given, each binding what it provides; boot() then boots them in the same order, once,
// and the app serves after. terminate() runs what the app asked to be run when it stops. The container has
// the app bound to Application and to Container.
export default class Application extends Container {
  readonly basePath: string;
  private readonly providers: ServiceProvider[] = [];
  private readonly terminators: Terminator[] = [];
  private booting: Promise<void> | null = null;
  private done = false;

  constructor(options: ApplicationOptions = {}) {
    super();
    this.basePath = options.basePath ?? process.cwd();
    this.instance(Application, this);
    this.instance(Container, this);

    for(const provider of options.providers ?? [])
      this.register(provider);
  }

  // Whether boot() has finished.
  get booted() {
    return this.done;
  }

  // Makes the provider and registers it, giving it back; one already registered is given back as it is. A
  // provider can't be registered once the app has started booting, as it would miss its boot.
  register<TProvider extends ServiceProvider>(provider: ServiceProviderClass<TProvider>): TProvider {
    const registered = this.providers.find((existing): existing is TProvider => existing instanceof provider);

    if(registered)
      return registered;

    if(this.booting)
      throw new Error(`${provider.name} can't be registered: the app has already started booting.`);

    const made = new provider(this);

    this.providers.push(made);
    made.register();

    return made;
  }

  // Boots every provider, in the order they were registered, each after the last has finished. Calling it
  // again gives the same promise, so the providers boot once.
  boot(): Promise<void> {
    this.booting ??= this.bootProviders();

    return this.booting;
  }

  // Runs `terminator` when the app stops.
  terminating(terminator: Terminator) {
    this.terminators.push(terminator);
  }

  // Runs what's to run when the app stops, in the order it was asked for, each after the last.
  async terminate() {
    for(const terminator of this.terminators)
      await terminator();
  }

  private async bootProviders() {
    for(const provider of this.providers)
      await provider.boot();

    this.done = true;
  }
}
