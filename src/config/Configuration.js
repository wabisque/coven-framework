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
   * @type {Readonly<Record<string, *>>}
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
   * @returns {Readonly<Record<string, *>>}
   */
  except(...keys) {
    if (!keys.length)
      throw new TypeError('except() requires at least one key.');

    return this._bag.except(...keys);
  }

  /**
   * @param {string} key
   * @param {*} [fallback = null]
   * @returns {*}
   */
  get(key, fallback = null) {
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
      .filter(name => /(^[^.]).*\.js$/.test(name))
      .map(name => ({ name: name.slice(0, -3), path: new URL(name, url) }))
      .filter(descriptor => lstatSync(descriptor.path).isFile())
      .map(async (descriptor) => this._bag.set(descriptor.name, (await import(descriptor.path.href)).default)));

    this._loaded = true;
  }

  /**
   * @param {string[]} keys
   * @returns {Readonly<Record<string, *>>}
   */
  only(...keys) {
    if (!keys.length)
      throw new TypeError('only() requires at least one key.');

    return this._bag.only(...keys);
  }
}
