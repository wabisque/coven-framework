export default class ManaCacheManager {
    /**
     * @param {ManaEngine} engine
     * @param {string} path
     */
    constructor(engine: ManaEngine, path: string);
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
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _path;
    /**
     *
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     */
    pull(source: string, options?: ManaTemplateOptions): ManaCache;
    /**
     * @param {string} handle
     * @returns {string}
     */
    resolve(handle: string): string;
}
import type { ManaEngine } from '#mana';
import type { ManaTemplateOptions } from '#~';
import { ManaCache } from '#mana';
//# sourceMappingURL=ManaCacheManager.d.ts.map