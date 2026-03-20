/**
 * @import { Application } from '#core';
 */

import { readdirSync, lstatSync } from 'node:fs';
import { DataBag } from '#util';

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
   * @readonly
   * @type {Record<string, *>}
   */
  get all() {
    return this._bag.all;
  }

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;

    this._bag = new DataBag;
    this._loaded = false;
  }

  /**
   * @param {string[]} keys
   * @returns {Record<string, *>}
   */
  except(...keys) {
    if (!keys.length)
      throw new TypeError('At least one key must be provided.');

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
    if (this._loaded)
      throw new Error('Configuration has already been loaded. load() can only be called once.');

    const url = new URL(this._app.configPath);

    await Promise.all(readdirSync(url)
      .filter(file => /(^[^.]).*\.js$/.test(file))
      .map(file => ({ name: file.slice(0, -3), path: new URL(file, url) }))
      .filter(file => lstatSync(file.path).isFile())
      .map(async (file) => this._bag.set(file.name, (await import(file.path.href)).default)));

    this._loaded = true;
  }

  /**
   * @param {string[]} keys
   * @returns {Record<string, *>}
   */
  only(...keys) {
    if (!keys.length)
      throw new TypeError('At least one key must be provided.');

    return this._bag.only(...keys);
  }
}
