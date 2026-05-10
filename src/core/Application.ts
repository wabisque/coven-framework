import { setApp } from '#internal/app';
import { type Provider } from '#provider';
import { Container } from '#util';

export default class Application extends Container {
  private providers: Set<Provider>;

  constructor() {
    super();

    this.providers = new Set;

    this.singleton(Application, new.target);
    this.instance(Application, this as Application);

    setApp(this);
  }

  async boot(): Promise<void> {
    for (const provider of this.providers)
      await provider.boot();
  }

  use(provider: new (app: this) => Provider): void;
  use(...providers: (new (app: this) => Provider)[]): void;
  use(...providers: (new (app: this) => Provider)[]): void {
    for (const ctor of providers) {
      if (this.providers.values().some(provider => provider.constructor === ctor))
        throw new Error('Provider already registered');

      const provider = new ctor(this);

      provider.register();

      this.providers.add(provider);
    }
  }
}
