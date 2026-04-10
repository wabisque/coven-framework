/**
 * @import { Provider } from '#provider';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

import { pathToFileURL } from 'node:url';
import { ErrorHandler, NotFoundHttpError } from '#error';
import { setApp } from '#internal/app.js';
import { Container } from '#util';

export default class Application extends Container {
  /**
   * @readonly
   * @type {string}
   */
  basePath;
  /**
   * @readonly
   * @type {string}
   */
  configPath;
  /**
   * @readonly
   * @type {string}
   */
  envPath;
  /**
   * @readonly
   * @type {string}
   */
  resourcePath;
  /**
   * @readonly
   * @type {string}
   */
  storagePath;

  /**
   * @private
   * @type {boolean}
   */
  _booted;
  /**
   * @private
   * @readonly
   * @type {Provider[]}
   */
  _providers;

  /**
   * @param {string} [basePath = pathToFileURL(process.cwd()).href]
   */
  constructor(basePath = pathToFileURL(process.cwd()).href) {
    super();

    this.basePath = basePath;

    this.configPath = new URL('config/', this.basePath).href;
    this.envPath = new URL('.env', this.basePath).href;
    this.resourcePath = new URL('resources/', this.basePath).href;
    this.storagePath = new URL('storage/', this.basePath).href;

    this._providers = [];

    this._booted = false;

    this.singleton(Application);

    this.instance(Application, this);

    setApp(this);
  }

  /**
   * @returns {Promise<void>}
   */
  async boot() {
    if (this._booted)
      throw new Error('Application has already been booted. boot() can only be called once.');

    for (const provider of this._providers)
      await provider.boot();

    this._booted = true;
  }

  /**
   * @param {typeof Provider[]} providers
   * @returns {void}
   */
  register(...providers) {
    if (!providers.length)
      throw new TypeError('register() requires at least one provider class.');

    for (const provider of providers) {
      if (this._providers.some((instance) => instance.constructor == provider))
        throw new Error(`Provider "${provider.name}" is already registered. Each provider can only be registered once.`);

      const instance = this.make(provider, this);

      instance.register();
      this._providers.push(instance);
    }
  }

  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async run(request) {
    try {
      if (!request.route)
        throw new NotFoundHttpError(`Route "${request.method} ${request.path}" not found.`);

      return await request.route.execute(request);
    } catch (/** @type {*} */ error) {
      return this.make(ErrorHandler).handle(request, error);
    }
  }
}
