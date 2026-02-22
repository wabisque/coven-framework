/**
 * @import Application from '#core/Application.js';
 */

import DataBag from '#util/DataBag.js';

export default class Configuration {
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  _app;
  /**
   * @private
   * @readonly
   * @type {DataBag}
   */
  _bag;
  /**
   * @private
   * @type {boolean}
   */
  _loaded;

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;

    this._bag = new DataBag;
    this._loaded = false;
  }

  /**
   * @returns {Record<string, *>}
   */
  all() {
    return this._bag.all();
  }

  /**
   * @param  {string[]} keys
   * @returns {Record<string, *>}
   */
  except(...keys) {
    return this._bag.except(...keys);
  }

  /**
   * @param {string} key
   * @param {*} [fallback]
   * @returns {*}
   */
  get(key, fallback = undefined) {
    return this._bag.get(key, fallback);
  }

  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this._bag.has(key);
  }

  /**
   * @returns {Promise<void>}
   */
  async load() {
    if(this._loaded)
      throw new Error('Configuration already loaded.');

    const url = new URL(this._app.configPath);
  }
}
