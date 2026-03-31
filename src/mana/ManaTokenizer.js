/**
 * @import { ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaBlockDirective, ManaTemplate } from '#mana';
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
   * @type {ManaBlockDirective[] | undefined}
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
    let { scope, breakpoint = null, bail = false } = options;

    this._template = template;
    this._index = start;
    this._breakpoint = breakpoint;
    this._scope = scope;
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

        const token = this._template.sample(this._index, { scope: this._scope, breakpoint: this._breakpoint });

        if (token) {
          this._converge(token);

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
   * @param {ManaToken} [next]
   * @returns {void}
   */
  _converge(next = undefined) {
    const prev = this._tokens.at(-1);
    let value = this._buffer;

    if(next?.type == 'BLOCK')
      value = this._buffer.replace(/(\n|\r|\r\n)[ \t]*$/g, '$1');
    else if (next?.type == 'EXPRESSION' && next.mute || next?.type?.match(/^PHRASE|SCRIPT$/))
      value = this._buffer.replace(/(\n|\r|\r\n)[ \t]*$/g, '');

    if (prev?.type == 'EXPRESSION' && prev.mute || prev?.type?.match(/^BLOCK|PHRASE|SCRIPT$/))
      value = this._buffer.replace(/^[ \t]*(\n|\r|\r\n)/g, '$1');

    if (value) {
      this._tokens.push({
        type: 'LITERAL',
        source: this._buffer,
        value,
        priority: 0,
      });
    }

    this._buffer = '';
  }
}
