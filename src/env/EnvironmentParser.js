import { parseEnv } from 'node:util';

import { EnvironmentTokenizer } from '#env';
import { clone } from '#util';

export default class EnvironmentParser {
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {Record<string, string>}
   */
  _record;
  /**
   * @private
   * @readonly
   * @type {string[]}
   */
  _tracked;
  /**
   * @private
   * @readonly
   * @type {string[]}
   */
  _treated;

  /**
   * @param {string} source
   */
  constructor(source) {
    const dict = parseEnv(source);

    this._record = {};

    for (const key in dict) {
      if (dict[key] !== undefined) this._record[key] = dict[key];
    }

    this._tracked = [];
    this._treated = [];
    this._done = false;
  }

  /**
   * @returns {Record<string, string>}
   */
  parse() {
    if (!this._done) {
      for (const key in this._record) this._interpolate(key);

      this._done = true;
    }

    return clone(this._record);
  }

  /**
   * @param {string} key
   * @returns {void}
   */
  _interpolate(key) {
    if (!(key in this._record) || this._treated.includes(key)) return;

    const tokens = new EnvironmentTokenizer(this._record[key]).tokenize();

    if (tokens.some((token) => token.type == 'VARIABLE')) {
      if (this._tracked.includes(key))
        throw new Error(`Circular dependency detected: [${key}]`);

      this._tracked.push(key);
    }

    this._record[key] =
      tokens.reduce((carry, token) => {
        if (token.type != 'VARIABLE') return carry + token.value;

        this._interpolate(token.value);

        const target =
          token.value in this._record
            ? this._record[token.value]
            : process.env[token.value];

        if (!token.fallback) return carry + (target ?? '');

        const fallback =
          token.fallback in this._record
            ? this._record[token.fallback]
            : process.env[token.fallback];

        this._interpolate(token.fallback);

        const check =
          (token.direction == 'DEFAULT' &&
            (!target || (!token.force && target === undefined))) ||
          (token.direction == 'ALTERNATE' &&
            (!!target || (!token.force && target !== undefined)));

        return carry + ((check ? fallback : target) ?? '');
      }, '') ?? '';

    this._tracked.splice(this._tracked.indexOf(key), 1);
    this._treated.push(key);
  }
}
