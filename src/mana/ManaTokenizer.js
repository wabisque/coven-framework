/**
 * @import { ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaEngine } from '#mana';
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
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @type {number}
   */
  _index;
  /**
   * @private
   * @readonly
   * @type {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]] | undefined}
   */
  _scope;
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
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
   * @param {boolean} [bail = false]
   */
  constructor(
    engine,
    template,
    breakpoint = null,
    scope = undefined,
    bail = false,
  ) {
    this._engine = engine;
    this._template = template;
    this._breakpoint = breakpoint;
    this._scope = scope;
    this._bail = bail;

    this._tokens = [];
    this._done = false;

    this._buffer = "";
    this._index = 0;
    this._char = this._template[this._index];
  }

  /**
   * @returns {ManaToken[]}
   */
  tokenize() {
    if (!this._done) {
      do {
        const broken =
          this._breakpoint?.test(this._template.slice(this._index)) ?? false;

        if (broken || !this._char) {
          this._converge();
          break;
        }

        const token = this._engine.try(
          this._template,
          this._index,
          this._breakpoint,
          this._scope,
        );

        if (token) {
          this._converge(token);

          if (token.type == "BLOCK" && token.scoped && this._bail) break;

          this._tokens.push(token);
          this._index += token.source.length - 1;
        } else this._buffer += this._char;

        this._char = this._template[this._index + 1] ?? "";
      } while (this._index++ < this._template.length);

      this._done = true;
    }

    return this._tokens;
  }

  /**
   * @param {ManaToken} [next]
   * @returns {void}
   */
  _converge(next = undefined) {
    const after = /^BLOCK|PHRASE$/.test(next?.type ?? "");
    const before = /^BLOCK|PHRASE$/.test(this._tokens.at(-1)?.type ?? "");
    let value = this._buffer;

    if (after) value = this._buffer.replace(/(\n|\r|\r\n)[ \t]*$/g, "$1");
    else if (before) value = this._buffer.replace(/^[ \t]*(\n|\r|\r\n)/g, "");

    if (value) {
      this._tokens.push({
        type: "LITERAL",
        source: this._buffer,
        value,
        priority: 0,
      });
    }

    this._buffer = "";
  }
}
