/**
 * @import Application from '#core/Application.js';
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
import type Application from '#core/Application.js';
//# sourceMappingURL=Provider.d.ts.map