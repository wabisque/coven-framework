/**
 * @import { QueryParsingToken } from '#~/index.js';
 */

export default class QueryParser {
  /**
   * @readonly
   * @type {RegExp}
   */
  static INDEX_REGEXP = /^0|[1-9]\d*$/;

  /**
   * @private
   * @type {string}
   */
  _query;
  /**
   * @private
   * @type {Record<string, *> | undefined}
   */
  _result;

  /**
   * @param {string} query
   */
  constructor(query) {
    this._query = query;
  }

  /**
   * @param {string} query
   * @returns {Record<string, *>}
   */
  static parse(query) {
    return new this(query).parse();
  }

  /**
   * @returns {Record<string, *>}
   */
  parse() {
    if (!!this._result)
      return structuredClone(this._result);

    this._result = Object.create(null);

    const tokens = this._tokenize();

    for (const token of tokens) {
      let scope = /** @type {Record<string, *>} */ (this._result);
      let key = token.key;

      if (/^[A-Za-z_$][A-Za-z\d_$]*(\[([A-Za-z_$][A-Za-z\d_$]*|0|[1-9]\d*)?\])+$/.test(token.key)) {
        const segments = token.key.slice(0, -1).split(/\]?\[/g);

        for (let index = 0; index < segments.length - 1; index++) {
          let current = segments[index];
          const indexedNext = !segments[index + 1] || QueryParser.INDEX_REGEXP.test(segments[index + 1]);

          if (current in scope) {
            if (typeof scope[current] == 'object' && !!scope[current]) {
              if (Array.isArray(scope[current]) && !indexedNext)
                scope[current] = { ...scope[current] };

              scope = scope[current];
            } else
              scope = scope[current] = indexedNext ? [scope[current]] : { '0': scope[current] };
          } else {
            current ||= this._next(scope);
            scope = scope[current] = indexedNext ? [] : {};
          }
        }

        key = segments.at(-1) || this._next(scope);
      }

      if (key in scope) {
        if (typeof scope[key] == 'object' && !!scope[key]) {
          const subkey = this._next(scope[key]);

          scope[key][subkey] = token.value;
        } else
          scope[key] = [scope[key], token.value];
      } else
        scope[key] = token.value;
    }

    return structuredClone(/** @type {Record<string, *>} */(this._result));
  }

  /**
   * @private
   * @param {Record<string, *> | *[]} scope
   * @returns {string}
   */
  _next(scope) {
    return (Array.isArray(scope) ? scope.length : Math.max(-1, ...Object.keys(scope).filter(key => QueryParser.INDEX_REGEXP.test(key)).map(Number)) + 1).toString();
  }

  /**
   * @private
   * @returns {QueryParsingToken[]}
   */
  _tokenize() {
    return [...new URLSearchParams(this._query)].map(([key, value]) => ({ key, value }));
  }
}
