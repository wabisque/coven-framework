import { setCurrentApplication } from "#internal/application";
import { join } from "node:path";
import { Config } from "@coven-js/config";
import { loadConfiguration, loadEnvironment, setCurrentConfig } from "@coven-js/config/internal/config";
import { Container } from "@coven-js/container";
import type { ApplicationOptions, ServiceProviderClass, Terminator } from "#foundation";
import type ServiceProvider from "#foundation/ServiceProvider";

// A Coven application (H1): its container, as Laravel's is, filled by its service providers. They're
// registered as they're given, each binding what it provides; boot() then loads the environment and the
// configuration (H6) and boots them in the same order, once, and the app serves after. terminate() runs what
// the app asked to be run when it stops. The container has the app bound to Application and to Container,
// and its configuration to Config.
export default class Application extends Container {
  readonly basePath: string;
  readonly configPath: string;
  private readonly givenConfig: Readonly<Record<string, unknown>> | null;
  private readonly providers: ServiceProvider[] = [];
  private readonly terminators: Terminator[] = [];
  private booting: Promise<void> | null = null;
  private done = false;

  constructor(options: ApplicationOptions = {}) {
    super();
    this.basePath = options.basePath ?? process.cwd();
    this.configPath = options.configPath ?? join(this.basePath, "config");
    this.givenConfig = options.config ?? null;
    this.instance(Application, this);
    this.instance(Container, this);
    this.instance(Config, new Config(this.givenConfig ?? {}));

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
    setCurrentApplication(this);
    this.booting ??= this.bootProviders();

    return this.booting;
  }

  // The environment the app runs in — `app.env` in its configuration, else APP_ENV, else "production" — or,
  // given names, whether it's one of them: `app.environment("local", "testing")`.
  environment(): string;
  environment(...names: string[]): boolean;
  environment(...names: string[]): string | boolean {
    const configured = this.make(Config).get("app.env");
    const name = typeof configured == "string" ? configured : process.env["APP_ENV"] ?? "production";

    return names.length ? names.includes(name) : name;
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

  // Loads the environment from the base path's `.env` files and the configuration from the config path, as
  // Laravel's bootstrappers do, unless the app was given its configuration; config() reads it from then. The
  // providers boot after, so their boot() and the factories they bound can read it; their register() can't.
  private async bootProviders() {
    if(!this.givenConfig) {
      loadEnvironment(this.basePath);
      this.instance(Config, new Config(await loadConfiguration(this.configPath)));
    }

    setCurrentConfig(this.make(Config));

    for(const provider of this.providers)
      await provider.boot();

    this.done = true;
  }
}
