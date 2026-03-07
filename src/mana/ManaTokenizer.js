/**
 * @import { ManaParsingToken } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */

export default class ManaTokenizer {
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
   * @type {ManaParsingToken[]}
   */
  _tokens;

  /**
   * @param {ManaEngine} engine
   * @param {string} template
   */
  constructor(engine, template) {
    this._engine = engine;
    this._template = template;

    this._tokens = [];
    this._done = false;

    this._buffer = '';
    this._index = 0;
    this._char = this._template[this._index];
  }

  /**
   * @returns {ManaParsingToken[]}
   */
  tokenize() {
    if (!this._done) {
      do {
        const token = this._engine.try(this._template, this._index);

        if ((token || !this._char) && this._buffer) {
          this._tokens.push({
            type: 'LITERAL',
            source: this._buffer,
            value: this._buffer
          });
          this._buffer = '';
        }

        if (token) {
          this._tokens.push(token),
            this._index += token.source.length - 1;
        } else
          this._buffer += this._char;
      } while ((this._char = this._template[this._index + 1] ?? '', this._index++ < this._template.length));

      this._done = true;
    }

    return this._tokens;
  }
}
