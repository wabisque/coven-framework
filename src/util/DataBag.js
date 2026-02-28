export default class DataBag {
  /**
   * @private
   * @readonly
   * @type {Record<string, *>}
   */
  _values;

  /**
   * @readonly
   * @type {Record<string, *>}
   */
  get all() {
    return structuredClone(this._values);
  }

  /**
   * @param {Record<string, *>} [initialValues = {}]
   */
  constructor(initialValues = {}) {
    this._values = Object.setPrototypeOf(initialValues, null);
  }

  /**
   * @param {[key: string, ...others: string[]]} keys
   */
  except(...keys) {
    const result = {};
    const values = Object.fromEntries(Object.keys(this._values).filter(key => !keys.includes(key)).map(key => [key, this._dig(key)]));

    for (const key in values) {
      const value = values[key];

      if (value !== undefined)
        this._insert(key, values[key], result);
    }

    return result;
  }

  /**
   * @param {string} key
   * @param {*} [fallback = null]
   * @returns {*}
   */
  get(key, fallback = null) {
    return this._dig(key) ?? fallback;
  }

  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this._dig(key) !== undefined;
  }

  /**
   * @param {Record<string, *>} record
   * @returns {void}
   */
  merge(record) {
    for (const key in record)
      this._insert(key, record[key]);
  }

  /**
   * @param {[key: string, ...others: string[]]} keys
   * @returns {Record<string, *>}
   */
  only(...keys) {
    const result = {};
    const values = Object.fromEntries(keys.map(key => [key, this._dig(key)]));

    for (const key in values) {
      const value = values[key];

      if (value !== undefined)
        this._insert(key, values[key], result);
    }

    return result;
  }

  /**
   * @param {string} key
   * @param {*} value
   * @returns {void}
   */
  set(key, value) {
    this._insert(key, value);
  }

  /**
   * @private
   * @param {string} key
   * @param {Record<string, *>} scope 
   * @returns {*}
   */
  _dig(key, scope = this._values) {
    if (key in scope)
      return structuredClone(scope[key]);

    if (key.includes('.')) {
      const [head, ...trail] = key.split('.');

      if (head in scope && typeof scope[head] == 'object' && !!scope[head])
        return this._dig(trail.join('.'), scope[head]);
    }

    return undefined;
  }

  /**
   * @param {string} key
   * @param {*} value
   * @param {Record<string, *>} [initialScope = this._values]
   * @returns {void}
   */
  _insert(key, value, initialScope = this._values) {
    const splits = key.split('.');
    const tail = /** @type {string} */ (splits.pop());
    let scope = initialScope;

    for (let index = 0; index < splits.length; index++) {
      const split = splits[index];

      if (!(split in scope && typeof scope[split] == 'object' && !!scope[split]))
        scope[split] = {};

      const keys = Object.keys(scope[split]).concat(splits[index + 1] ?? tail);
      const sequential = keys.every(key => /^[1-9]\d*$/.test(key)
        && keys.some(otherKey => key == '0'
          || Number(key) - Number(otherKey) == 1));

      if (Array.isArray(scope[split]) && !sequential)
        scope[split] = { ...scope[split] };
      else if (sequential)
        scope[split] = keys
          .toSorted((key, otherKey) => Number(key) - Number(otherKey))
          .map(key => scope[split][key]);

      scope = scope[split];
    }

    scope[tail] = value;
  }
}
