/**
 * @import { Application } from '#core';
 */

import { readFileSync } from 'node:fs';
import { EnvironmentParser } from '#env';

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
   * @type {Readonly<Record<string, (boolean | number | string)?>>}
   */
  get all() {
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
   * @param  {string[]} keys
   * @returns {Readonly<Record<string, (boolean | number | string)?>>}
   */
  except(...keys) {
    if (!keys.length)
      throw new TypeError('except() requires at least one key.');

    return this._gather(...Object.keys(process.env).filter((key) => !keys.includes(key)));
  }

  /**
   * @param {string} key
   * @param {(boolean | number | string)?} [fallback = null]
   * @returns {(boolean | number | string)?}
   */
  get(key, fallback = null) {
    if (this._cache[key] === undefined)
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
   * @returns {void}
   */
  load() {
    if (this._loaded)
      throw new Error('Environment has already been loaded. load() can only be called once.');

    const source = readFileSync(new URL(this._app.envPath), 'utf-8');
    const record = new EnvironmentParser(source).parse();

    for (const key in record)
      process.env[key] = record[key];

    this._loaded = true;
  }

  /**
   * @param {string[]} keys
   * @returns {Readonly<Record<string, (boolean | number | string)?>>}
   */
  only(...keys) {
    if (!keys.length)
      throw new TypeError('only() requires at least one key.');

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
   * @param {string[]} keys
   * @returns {Record<string, (boolean | number | string)?>}
   */
  _gather(...keys) {
    /** @type {Record<string, (boolean | number | string)?>} */
    const result = {};

    for (const key of keys)
      result[key] = this.get(key);

    return result;
  }
}
