/**
 * @import Application from '#core/Application.js';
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
     * @param {number} v
     * @returns {void}
     */
    register(v: number): void;
}
import type Application from '#core/Application.js';
//# sourceMappingURL=Provider.d.ts.map