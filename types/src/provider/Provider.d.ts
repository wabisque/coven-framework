/**
 * @import { Application } from '#core';
 */
/**
 * @abstract
 */
export default class Provider {
    /**
     * @param {Application} app
     */
    constructor(app: Application);
    /**
     * @protected
     * @readonly
     * @type {Application}
     */
    protected readonly _app: Application;
    /**
     * @returns {Promise<void>}
     */
    boot(): Promise<void>;
    /**
     * @returns {void}
     */
    register(): void;
}
import type { Application } from '#core';
//# sourceMappingURL=Provider.d.ts.map