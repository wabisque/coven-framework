/**
 * @import { ManaTemplateOptions } from '#~';
 * @import { ManaEngine } from '#mana';
 */

import { ManaCache } from '#mana';

export default class ManaCacheManager {
  /**
   * @readonly
   * @type {ManaEngine}
   */
  engine;

  /**
   * @private
   * @readonly
   * @type {ManaCache[]}
   */
  _caches;

  /**
   * @param {ManaEngine} engine
   */
  constructor(engine) {
    this.engine = engine;

    this._caches = [];
  }

  /**
   * 
   * @param {string} source
   * @param {ManaTemplateOptions} [options]
   */
  pull(source, options = undefined) {
    /** @type {ManaCache} */
    let cache;

    for (cache of this._caches) {
      if (cache.test(source, options))
        return cache;
    }

    this._caches.push(cache = new ManaCache(this, source, options));

    return cache;
  }
}
