import { parseEnv } from 'node:util';
import { EnvironmentTokenizer } from '#env/index.js';

export default class EnvironmentParser {
  private done: boolean;
  private readonly record: Record<string, string>;
  private readonly tracked: string[];
  private readonly treated: string[];

  constructor(source: string) {
    this.record = {};

    const values = parseEnv(source);

    for (const key in values) {
      if (values[key] !== undefined)
        this.record[key] = values[key];
    }

    this.tracked = [];
    this.treated = [];

    this.done = false;
  }

  parse(): Record<string, string> {
    if (!this.done) {
      for (const key in this.record)
        this.interpolate(key);

      this.done = true;
    }

    return this.record;
  }

  /**
   * @private
   * @param {string} key
   * @returns {void}
   */
  private interpolate(key: string): void {
    if (!Object.hasOwn(this.record, key) || this.treated.includes(key))
      return;

    const tokens = new EnvironmentTokenizer(this.record[key]).tokenize();

    if (tokens.some((token) => token.type == 'VARIABLE')) {
      if (this.tracked.includes(key))
        throw new Error(`Circular dependency detected in environment variable "${key}". Variable references itself directly or indirectly.`);

      this.tracked.push(key);
    }

    this.record[key] = '';

    for (const token of tokens) {
      let value: string | undefined = token.value;

      if (token.type == 'VARIABLE') {
        this.interpolate(token.value);

        value = Object.hasOwn(this.record, token.value) ? this.record[token.value] : process.env[token.value];

        if (token.fallback) {
          this.interpolate(token.fallback);

          const fallback = Object.hasOwn(this.record, token.fallback) ? this.record[token.fallback] : process.env[token.fallback];
          const check = (token.direction == 'DEFAULT' && (!value || (!token.force && value === undefined)))
            || (token.direction == 'ALTERNATE' && (!!value || (!token.force && value !== undefined)));

          if (check)
            value = fallback;
        }
      }

      this.record[key] += value ?? '';
    }

    this.tracked.splice(this.tracked.indexOf(key), 1);
    this.treated.push(key);
  }
}
