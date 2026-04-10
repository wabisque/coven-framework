export default class ManaCacheManager {
    /**
     * @param {ManaEngine} engine
     */
    constructor(engine: ManaEngine);
    /**
     * @readonly
     * @type {ManaEngine}
     */
    readonly engine: ManaEngine;
    /**
     * @private
     * @readonly
     * @type {ManaCache[]}
     */
    private readonly _caches;
    /**
     *
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     */
    pull(source: string, options?: ManaTemplateOptions): ManaCache;
}
import type { ManaEngine } from '#mana';
import type { ManaTemplateOptions } from '#~';
import { ManaCache } from '#mana';
//# sourceMappingURL=ManaCacheManager.d.ts.map