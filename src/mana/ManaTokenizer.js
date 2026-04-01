/**
 * @import { ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaDirective, ManaTemplate } from '#mana';
 */

export default class ManaTokenizer {
  /**
   * @private
   * @readonly
   * @type {boolean}
   */
  _bail;
  /**
   * @private
   * @type {RegExp | undefined}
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
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {ManaToken['type'][] | undefined}
   */
  _ignore;
  /**
   * @private
   * @type {number}
   */
  _index;
  /**
   * @private
   * @readonly
   * @type {ManaDirective[][]}
   */
  _scope;
  /**
   * @private
   * @readonly
   * @type {ManaTemplate}
   */
  _template;
  /**
   * @private
   * @readonly
   * @type {ManaToken[]}
   */
  _tokens;

  /**
   * @param {ManaTemplate} template
   * @param {number} [start = 0]
   * @param {ManaTokenizerOptions} [options = {}]
   */
  constructor(template, start = 0, options = {}) {
    let { scope = [], ignore, breakpoint, bail = false } = options;

    this._template = template;
    this._index = start;
    this._scope = scope;
    this._ignore = ignore;
    this._breakpoint = breakpoint;
    this._bail = bail;

    this._tokens = [];

    this._done = false;
    this._buffer = '';
    this._char = this._template.source[this._index];
  }

  /**
   * @returns {ManaToken[]}
   */
  tokenize() {
    if (!this._done) {
      do {
        const broken = this._breakpoint?.test(this._template.source.slice(this._index)) ?? false;

        if (broken || !this._char) {
          this._converge();

          break;
        }

        const token = this._template.sample(this._index, { scope: this._scope, ignore: this._ignore, breakpoint: this._breakpoint });

        if (token && !this._ignore?.includes(token.type)) {
          this._converge();

          if (token.type == 'BLOCK' && token.scoped && this._bail)
            break;

          this._tokens.push(token);
          this._index += token.source.length - 1;
        } else
          this._buffer += this._char;

        this._char = this._template.source[this._index + 1] ?? '';
      } while (this._index++ < this._template.source.length);

      this._done = true;
    }

    return this._tokens;
  }

  /**
   * @returns {void}
   */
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
