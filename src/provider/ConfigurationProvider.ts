import { Configuration } from '#config';
import { Provider } from '#provider';

export default class ConfigurationProvider extends Provider {
  override async boot(): Promise<void> {
    await this.app.make(Configuration).load();
  }

  override register(): void {
    this.app.singleton(Configuration, (app) => new Configuration(app));
  }
}
