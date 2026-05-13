import { setApp } from '#internal/app';
import type { Provider } from '#provider';
import { Container } from '#util';

export default class Application extends Container {
  private booted: boolean;
  private readonly providers: Provider[];

  constructor() {
    super();

    this.providers = [];
    this.booted = false;

    this.singleton(Application, () => this as Application);
    this.instance(Application, this as Application);

    setApp(this);
  }

  async boot(): Promise<void> {
    if (this.booted)
      throw new Error('Application has already been booted. boot() can only be called once.');

    for (const provider of this.providers)
      await provider.boot();

    this.booted = true;
  }

  use(provider: new (app: Application) => Provider, ...others: (new (app: Application) => Provider)[]): void {
    const providers = [provider, ...others];

    for (const abstract of providers) {
      if (this.providers.some(provider => provider.constructor == abstract))
        throw new Error(`Provider "${abstract.name}" is already registered. Each provider can only be registered once.`);

      const provider = new abstract(this);

      provider.register();

      this.providers.push(provider);
    }
  }
}
