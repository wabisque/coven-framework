/**
 * @import { EnvironmentParsingToken } from '#~/index.js';
 * @import Application from '#core/Application.js';
 */

import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

import FiniteAutomaton from '#util/FiniteAutomaton.js';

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

    console.log(process.env);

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

    if (value != null) {
      const tokens = this._tokenize(value);

      if (tokens.some(token => token.type == 'VARIABLE')) {
        if (tracks.includes(key))
          throw new Error(`Circular dependency detected: [${key}]`);

        tracks.push(key);
      }

      // console.log(`[${key}]:`, tokens);

      value = tokens.reduce((carry, token) => {
        if (token.type == 'VARIABLE') {
          this._insert(token.value, dictionary, tracks);

          if (!token.fallback)
            return carry + (process.env[token.value] ?? '');

          this._insert(token.fallback, dictionary, tracks);

          const check = token.direction == 'DEFAULT' && !token.force && !(token.value in process.env)
            || token.direction == 'DEFAULT' && !!token.force && !process.env[token.value]
            || token.direction == 'ALTERNATE' && !token.force && token.value in process.env
            || token.direction == 'ALTERNATE' && !!token.force && !!process.env[token.value];

          return `${carry}${(check ? process.env[token.fallback] : process.env[token.value]) ?? ''}`;
        }

        return carry + token.value;
      }, '') ?? '';
    }

    process.env[key] = value ?? process.env[key];

    tracks.splice(tracks.indexOf(key), 1);

    delete dictionary[key];
  }

  /**
   * @param {string} value
   * @returns {EnvironmentParsingToken[]}
   */
  _tokenize(value) {
    const automaton = new FiniteAutomaton(
      value,
      {
        buffer: '',
        source: '',
        fallback: '',
        direction: /** @type {'DEFAULT' | 'ALTERNATE' | null} */ (null),
        force: false,
        tokens: /** @type {EnvironmentParsingToken[]} */ ([]),
      },
      {
        LITERAL: (context, char = '') => {
          const change = {
            '$': 'VARIABLE',
            '\\': 'ESCAPE',
            '': 'END',
          }[char];

          if (change) {
            if (context.source || context.buffer) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.buffer,
              });
            }

            context.source = char;
            context.buffer = '';

            return change;
          }

          context.source += char;
          context.buffer += char;
        },
        VARIABLE: (context, char = '') => {
          if (!/[A-Za-z_{]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (char == '{')
            return 'BRACED_VARIABLE';

          context.buffer += char;

          return 'VARIABLE_NAME';
        },
        VARIABLE_NAME: (context, char = '') => {
          if (!/[A-Za-z_\d]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            context.tokens.push({
              type: 'VARIABLE',
              source: context.source,
              value: context.buffer,
            });

            context.source = char;
            context.buffer = change ? '' : char;

            return change ?? 'LITERAL';
          }

          context.source += char;
          context.buffer += char;
        },
        BRACED_VARIABLE: (context, char = '') => {
          if (!/[A-Za-z_\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (/[A-Za-z_]/.test(char)) {
            context.buffer += char;

            return 'BRACED_VARIABLE_NAME';
          }
        },
        BRACED_VARIABLE_NAME: (context, char = '') => {
          if (!/[A-Za-z_:+-}\d\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (/[A-Za-z_\d]/.test(char))
            context.buffer += char;

          if (char == '}')
            return 'BRACED_VARIABLE_END';

          if (/\s/.test(char))
            return 'BRACED_VARIABLE_NAME_END';

          if (/[-+:]/.test(char)) {
            if (char == ':') {
              context.force = true;

              return 'BRACED_VARIABLE_DIRECTION';
            }

            context.direction = char == '-' ? 'DEFAULT' : 'ALTERNATE';

            return 'BRACED_VARIABLE_FALLBACK';
          }
        },
        BRACED_VARIABLE_NAME_END: (context, char = '') => {
          if (!/[-+:}\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (char == '}')
            return 'BRACED_VARIABLE_END';

          if (/[-+:]/.test(char)) {
            if (char == ':') {
              context.force = true;

              return 'BRACED_VARIABLE_DIRECTION';
            }

            context.direction = char == '-' ? 'DEFAULT' : 'ALTERNATE';

            return 'BRACED_VARIABLE_FALLBACK';
          }
        },
        BRACED_VARIABLE_DIRECTION: (context, char = '') => {
          if (!/[-+\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            context.direction = null;
            context.force = false;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (/[-+]/.test(char)) {
            context.direction = char == '-' ? 'DEFAULT' : 'ALTERNATE';

            return 'BRACED_VARIABLE_FALLBACK';
          }
        },
        BRACED_VARIABLE_FALLBACK: (context, char = '') => {
          if (!/[A-Za-z_\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            context.direction = null;
            context.force = false;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (/[A-Za-z_]/.test(char)) {
            context.fallback = char;

            return 'BRACED_VARIABLE_FALLBACK_NAME';
          }
        },
        BRACED_VARIABLE_FALLBACK_NAME: (context, char = '') => {
          if (!/[A-Za-z_}\d\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            context.direction = null;
            context.force = false;
            context.fallback = '';

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (/[A-Za-z_\d]/.test(char))
            context.fallback += char;

          if (/\s/.test(char))
            return 'BRACED_VARIABLE_FALLBACK_END';

          return char == '}' ? 'BRACED_VARIABLE_END' : null;
        },
        BRACED_VARIABLE_FALLBACK_END: (context, char = '') => {
          if (!/[}\s]/.test(char)) {
            const change = {
              '$': 'VARIABLE',
              '\\': 'ESCAPE',
              '': 'END',
            }[char];

            if (change) {
              context.tokens.push({
                type: 'LITERAL',
                source: context.source,
                value: context.source,
              });

              context.source = char;
              context.buffer = '';
            } else
              context.buffer = context.source += char;

            context.fallback = '';
            context.direction = null;
            context.force = false;

            return change ?? 'LITERAL';
          }

          context.source += char;

          if (char == '}')
            return 'BRACED_VARIABLE_END';
        },
        BRACED_VARIABLE_END: (context, char = '') => {
          context.tokens.push({
            type: 'VARIABLE',
            source: context.source,
            value: context.buffer,
            fallback: context.fallback || undefined,
            direction: context.direction ?? undefined,
            force: context.force,
          });

          const change = {
            '$': 'VARIABLE',
            '\\': 'ESCAPE',
            '': 'END',
          }[char];

          context.source = char;
          context.buffer = change ? '' : char;
          context.fallback = '';
          context.force = false;
          context.direction = null;

          return change ?? 'LITERAL';
        },
        ESCAPE: (context, char = '') => {
          if (/[$\\]/.test(char)) {
            context.tokens.push({
              type: 'ESCAPE',
              source: context.source + char,
              value: char,
            });

            context.source = '';
          } else
            context.buffer = context.source += char;

          return 'LITERAL';
        },
      },
      'LITERAL',
    );

    return automaton.run().tokens;
  }
}
