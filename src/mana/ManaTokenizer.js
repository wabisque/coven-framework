/**
 * @import { ManaToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */

export default class ManaTokenizer {
  /**
   * @private
   * @type {RegExp?}
   */
  _breakpoint;
  /**
   * @private
   * @type {string}
   */
  _buffer;
  /**
   * @private
   * @type {string}
   */
  _char;
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @type {number}
   */
  _index;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _template;
  /**
   * @private
   * @readonly
   * @type {ManaToken[]}
   */
  _tokens;

  /**
   * @param {ManaEngine} engine
   * @param {string} template
   * @param {RegExp?} [breakpoint = null]
   */
  constructor(engine, template, breakpoint = null) {
    this._engine = engine;
    this._template = template;
    this._breakpoint = breakpoint;
    this._tokens = [];
    this._done = false;

    this._buffer = '';
    this._index = 0;
    this._char = this._template[this._index];
  }

  /**
   * @returns {ManaToken[]}
   */
  tokenize() {
    if (!this._done) {
      do {
        const broken = this._breakpoint?.test(this._template.slice(this._index)) ?? false;

        if (broken || !this._char) {
          this._converge();
          break;
        }

        const token = this._engine.try(this._template, this._index);

        if (token) {
          this._converge();
          this._tokens.push(token);
          this._index += token.source.length - 1;
        } else
          this._buffer += this._char;

        this._char = this._template[this._index + 1] ?? '';
      } while (this._index++ < this._template.length);

      this._done = true;
    }

    return this._tokens;
  }

  _converge() {
    if (this._buffer) {
      this._tokens.push({
        type: 'LITERAL',
        source: this._buffer,
        value: this._buffer,
        priority: 0,
      });
    }

    this._buffer = '';
  }
}
