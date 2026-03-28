import { parseEnv } from 'node:util';
import { EnvironmentTokenizer } from '#env';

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
    const record = parseEnv(source);

    this._record = {};

    for (const key in record) {
      if (record[key] !== undefined)
        this._record[key] = record[key];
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
      for (const key in this._record)
        this._interpolate(key);

      this._done = true;
    }

    return this._record;
  }

  /**
   * @private
   * @param {string} key
   * @returns {void}
   */
  _interpolate(key) {
    if (!Object.hasOwn(this._record, key) || this._treated.includes(key))
      return;

    const tokens = new EnvironmentTokenizer(this._record[key]).tokenize();

    if (tokens.some((token) => token.type == 'VARIABLE')) {
      if (this._tracked.includes(key))
        throw new Error(`Circular dependency detected in environment variable "${key}". Variable references itself directly or indirectly.`);

      this._tracked.push(key);
    }

    this._record[key] = '';

    for (const token of tokens) {
      /** @type {string | undefined} */
      let value = token.value;

      if (token.type == 'VARIABLE') {
        this._interpolate(token.value);

        value = Object.hasOwn(this._record, token.value) ? this._record[token.value] : process.env[token.value];

        if (token.fallback) {
          this._interpolate(token.fallback);

          const fallback = Object.hasOwn(this._record, token.fallback) ? this._record[token.fallback] : process.env[token.fallback];
          const check = (token.direction == 'DEFAULT' && (!value || (!token.force && value === undefined)))
            || (token.direction == 'ALTERNATE' && (!!value || (!token.force && value !== undefined)));

          if (check)
            value = fallback;
        }
      }

      this._record[key] += value ?? '';
    }

    this._tracked.splice(this._tracked.indexOf(key), 1);
    this._treated.push(key);
  }
}
