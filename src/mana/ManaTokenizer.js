/**
 * @import { ManaToken } from '#~';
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
   * @param {RegExp?} [breakpoint = null]
   * @param {ManaBlockDirective[]} [scope]
   * @param {boolean} [bail = false]
   */
  constructor(template, start = 0, breakpoint = null, scope = undefined, bail = false) {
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
        const broken =
          this._breakpoint?.test(this._template.source.slice(this._index)) ?? false;

        if (broken || !this._char) {
          this._converge();

          break;
        }

        const token = this._template.sample(this._index, this._breakpoint, this._scope);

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
    const after = /^BLOCK|PHRASE$/.test(next?.type ?? '');
    const before = /^BLOCK|PHRASE$/.test(this._tokens.at(-1)?.type ?? '');
    let value = this._buffer;

    if (after)
      value = this._buffer.replace(/(\n|\r|\r\n)[ \t]*$/g, '$1');
    else if (before)
      value = this._buffer.replace(/^[ \t]*(\n|\r|\r\n)/g, '');

    if (value) {
      this._tokens.push({
        type: 'LITERAL',
        start: this._template.position(this._index - this._buffer.length),
        end: this._template.position(this._index - 1),
        source: this._buffer,
        value,
        priority: 0,
      });
    }

    this._buffer = '';
  }
}
