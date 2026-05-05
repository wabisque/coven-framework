import type { ManaTemplateOptions } from '#~';
import { ManaCache, type ManaEngine } from '#mana';

export default class ManaCacheManager {

  readonly engine: ManaEngine;

  /**
   * @private
   * @readonly
   * @type {ManaCache[]}
   */
  private caches: ManaCache[];

  constructor(engine: ManaEngine) {
    this.engine = engine;

    this.caches = [];
  }

  pull(source: string, options?: ManaTemplateOptions): ManaCache {
    let cache: ManaCache;

    for (cache of this.caches) {
      if (cache.test(source, options))
        return cache;
    }

    this.caches.push(cache = new ManaCache(this, source, options));

    return cache;
  }
}
