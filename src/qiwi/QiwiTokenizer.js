/**
 * @import { QiwiToken } from '#~';
 */

export default class QiwiTokenizer {
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _query;
  /**
   * @private
   * @readonly
   * @type {QiwiToken[]}
   */
  _tokens;

  /**
   * @param {string} query
   */
  constructor(query) {
    this._query = query;

    this._tokens = [];
    this._done = false;
  }

  /**
   * @returns {QiwiToken[]}
   */
  tokenize() {
    if (!this._done) {
      const params = new URLSearchParams(this._query);

      for (const [name, value] of params.entries()) {
        let key = [name];

        if (
          /^[A-Za-z_$][A-Za-z\d_$]*(\[([A-Za-z_$][A-Za-z\d_$]*|0|[1-9]\d*)?\])+$/.test(
            name,
          )
        )
          key = name.slice(0, -1).split(/\]?\[/g);

        this._tokens.push({
          source: `${name}=${value}`,
          key,
          value,
        });
      }

      this._done = true;
    }

    return this._tokens;
  }
}
