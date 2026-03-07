import Configuration from '#config/Configuration.js';
import Provider from '#provider/Provider.js';

export default class ConfigurationProvider extends Provider {
  /**
   * @override
   * @returns {Promise<void>}
   */
  async boot() {
    await this._app.make(Configuration).load();
  }

  /**
   * @override
   * @returns {void}
   */
  register() {
    this._app.singleton(Configuration, app => new Configuration(app));
  }
}
