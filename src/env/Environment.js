/**
 * @import Application from '#core/Application.js';
 */

import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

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
   * @type {Record<string, (boolean | number | string)?>}
   */
  get all() {
    const result = /** @type {Record<string, (boolean | number | string)?>} */ ({});

    for (const key of Object.keys(process.env))
      result[key] = this.get(key);

    return result;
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
    const result = /** @type {Record<string, (boolean | number | string)?>} */ ({});

    for (const key of Object.keys(process.env).filter(key => !keys.includes(key)))
      result[key] = this.get(key);

    return result;
  }

  /**
   * @param {string} key
   * @param {(boolean | number | string)?} [fallback = null]
   * @returns {(boolean | number | string)?}
   */
  get(key, fallback = null) {
    if (key in this._cache)
      return structuredClone(this._cache[key]) ?? fallback;

    if (key in process.env && process.env[key] != null) {
      /**
       * @type {(boolean | number | string)?}
       */
      let value = process.env[key];

      switch (true) {
        case /^true|\(true\)$/i.test(value):
          value = true;
          break;
        case /^false|\(false\)$/i.test(value):
          value = false;
          break;
        case /^empty|\(empty\)$/i.test(value):
          value = '';
          break;
        case /^null|\(null\)$/i.test(value):
          value = null;
          break;
        case /^[-+]?(\d+\.?\d*|\d*\.\d+)(e[+-]?\d+)?$/i.test(value):
          value = Number(value);
          break;
      }

      return (this._cache[key] = value) ?? fallback;
    }

    return fallback;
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
    const dictionary = parseEnv(source.toString());
    const tracks = /** @type {string[]} */ ([]);

    for (const key in dictionary)
      this._insert(key, dictionary, tracks);

    this._loaded = true;
  }

  /**
   * @param {[key: string, ...others: string[]]} keys
   * @returns {Record<string, (boolean | number | string)?>}
   */
  only(...keys) {
    const result = /** @type {Record<string, (boolean | number | string)?>} */ ({});

    for (const key of keys)
      result[key] = this.get(key);

    return result;
  }

  /**
   * @private
   * @param {string} key
   * @param {Record<string, string | undefined>} dictionary
   * @param {string[]} tracks
   * @returns {void}
   */
  _insert(key, dictionary, tracks) {
    if (!(key in dictionary))
      return;

    let value = dictionary[key];

    if (typeof value == 'string') {
      const matches = [...value.matchAll(/\$(?:(?<dependency>[A-Za-z_][A-Za-z_\d]*)|\{\s*(?<dependency>[A-Za-z_][A-Za-z_\d]*)\s*(?:(?<force>:)?\s*(?<check>[+-])\s*(?<fallback>[A-Za-z_][A-Za-z_\d]*))?\s*\})/g)];

      if (matches.length >= 1) {
        if (tracks.includes(key))
          throw new Error(`Circular dependency detected: [${key}]`);

        tracks.push(key);

        let offset = 0;

        for (const match of matches) {
          const dependency = /** @type {string} */ (match.groups?.dependency);
          const fallback = match.groups?.fallback ?? '';

          this._insert(dependency, dictionary, tracks);

          if (fallback)
            this._insert(fallback, dictionary, tracks);

          const check = match.groups?.check;
          const force = !!match.groups?.force;
          const useFallback = (check == '-' && (!(dependency in process.env) || force && !process.env[dependency]))
            || (check == '+' && dependency in process.env && (!force || !!process.env[dependency]));
          const interpolation = (useFallback ? process.env[fallback] : process.env[dependency]) ?? '';
          const start = match.index + offset;
          const length = match[0].length;

          value = value.slice(0, start) + interpolation + value.slice(start + length);
          offset += interpolation.length - length;
        }
      }
    }

    process.env[key] = value ?? process.env[key];

    tracks.splice(tracks.indexOf(key), 1);

    delete dictionary[key];
  }
}
