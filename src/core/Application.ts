import { pathToFileURL } from 'node:url';
import { Container } from '@ighx/util';
import { setApp } from '#internal/app.js';
import { type Provider } from '#provider';
import { type Request } from '#request';
import { type Response } from '#response';

export default class Application extends Container {
  readonly basePath: string;
  readonly configPath: string;
  readonly envPath: string;
  readonly publicPath: string;
  readonly resourcePath: string;
  readonly storagePath: string;

  private booted: boolean;
  private readonly providers: Provider[];

  constructor(basePath: string = pathToFileURL(process.cwd()).href) {
    super();

    this.basePath = basePath;

    this.configPath = new URL('config/', this.basePath).href;
    this.envPath = new URL('.env', this.basePath).href;
    this.publicPath = new URL('public/', this.basePath).href;
    this.resourcePath = new URL('resources/', this.basePath).href;
    this.storagePath = new URL('storage/', this.basePath).href;

    this.providers = [];
    this.booted = false;

    this.singleton(Application);
    this.instance(Application, this);

    setApp(this);
  }

  async boot(): Promise<void> {
    if (this.booted)
      throw new Error('Application has already been booted. boot() can only be called once.');

    for (const provider of this.providers)
      await provider.boot();

    this.booted = true;
  }

  register(...providers: (new (...args: any[]) => Provider)[]): void {
    if (!providers.length)
      throw new TypeError('register() requires at least one provider class.');

    for (const provider of providers) {
      if (this.providers.some((instance) => instance.constructor == provider))
        throw new Error(`Provider "${provider.name}" is already registered. Each provider can only be registered once.`);

      const instance = this.make(provider, this);

      instance.register();

      this.providers.push(instance);
    }
  }

  async run(request: Request): Promise<Response> {
    return await request.execute();
  }
}
