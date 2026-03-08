import { Environment } from '#env';
import { Provider } from '#provider';

export default class EnvironmentProvider extends Provider {
  /**
   * @override
   * @returns {Promise<void>}
   */
  async boot() {
    await this._app.make(Environment).load();
  }

  /**
   * @override
   * @returns {void}
   */
  register() {
    this._app.singleton(Environment, app => new Environment(app));
  }
}
