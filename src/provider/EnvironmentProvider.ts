import { Environment } from '#env';
import { Provider } from '#provider';

export default class EnvironmentProvider extends Provider {
  override async boot(): Promise<void> {
    this.app.make(Environment).load();
  }

  override register(): void {
    this.app.singleton(Environment, (app) => new Environment(app));
  }
}
