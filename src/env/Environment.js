/**
 * @import Application from '#core/Application.js';
 */

import { readFile } from 'node:fs/promises';

import EnvironmentParser from '#env/EnvironmentParser.js';

export default class Environment {
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  _app;
  /**
   * @private
   * @readonly
   * @type {Record<string, (boolean | number | string)?>}
   */
  _cache;
  /**
   * @private
   * @type {boolean}
   */
  _loaded;

  /**
   * @readonly
   * @returns {Record<string, (boolean | number | string)?>}
   */
  all() {
    return this._gather(...Object.keys(process.env));
  }

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;

    this._cache = {};
    this._loaded = false;
  }

  /**
   * @param  {[key: string, ...others: string[]]} keys
   * @returns {Record<string, (boolean | number | string)?>}
   */
  except(...keys) {
    return this._gather(...Object.keys(process.env).filter(key => !keys.includes(key)));
  }

  /**
   * @param {string} key
   * @param {(boolean | number | string)?} [fallback = null]
   * @returns {(boolean | number | string)?}
   */
  get(key, fallback = null) {
    if (!(key in this._cache))
      this._cache[key] = this._convert(process.env[key]);

    return this._cache[key] ?? fallback;
  }

  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return process.env[key] !== undefined || this._cache[key] !== undefined;
  }

  /**
   * @returns {Promise<void>}
   */
  async load() {
    if (this._loaded)
      throw new Error('Environment already loaded.');

    const source = await readFile(new URL(this._app.envPath));
    const parser = new EnvironmentParser(source.toString());
    const record = parser.parse();

    for (const key in record)
      process.env[key] = record[key];

    this._loaded = true;
  }

  /**
   * @param {[key: string, ...others: string[]]} keys
   * @returns {Record<string, (boolean | number | string)?>}
   */
  only(...keys) {
    return this._gather(...keys);
  }

  /**
   * @private
   * @param {string?} [value]
   * @returns {(boolean | number | string)?}
   */
  _convert(value) {
    if (value == null)
      return null;

    switch (true) {
      case /^true|\(true\)$/i.test(value):
        return true;
      case /^false|\(false\)$/i.test(value):
        return false;
      case /^empty|\(empty\)$/i.test(value):
        return '';
      case /^null|\(null\)$/i.test(value):
        return null;
      case /^[-+]?(\d+\.?\d*|\d*\.\d+)(e[+-]?\d+)?$/i.test(value):
        return Number(value);
      default:
        return value;
    }
  }

  /**
   * @private
   * @param  {string[]} keys
   * @returns {Record<string, (boolean | number | string)?>}
   */
  _gather(...keys) {
    const result = /** @type {Record<string, (boolean | number | string)?>} */ ({});

    for (const key of keys)
      result[key] = this.get(key);

    return result;
  }
}
