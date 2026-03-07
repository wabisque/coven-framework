/**
 * @import Request from '#core/Request.js';
 * @import Response from '#core/Response.js';
 * @import Provider from '#provider/Provider.js';
 */

import { pathToFileURL } from 'node:url';

import ErrorHandler from '#error/ErrorHandler.js';
import NotFoundHttpError from '#error/NotFoundHttpError.js';
import { setApp } from '#internal/app.js';
import Container from '#util/Container.js';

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
      throw new Error('Application already booted.');

    for (const provider of this._providers)
      await provider.boot();

    this._booted = true;
  }

  /**
   * @param {[provider: typeof Provider, ...others: typeof Provider[]]} providers
   * @returns {void}
   */
  register(...providers) {
    for (const provider of providers) {
      if (this._providers.some(instance => instance.constructor == provider))
        throw new Error(`Provider [${provider.name}] already registered.`);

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
        throw new NotFoundHttpError;

      return await request.route.execute(request);
    } catch (error) {
      return this.make(ErrorHandler).handle(error, request);
    }
  }
}
