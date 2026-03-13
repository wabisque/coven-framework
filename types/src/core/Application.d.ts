export default class Application extends Container {
    /**
     * @param {string} [basePath = pathToFileURL(process.cwd()).href]
     */
    constructor(basePath?: string);
    /**
     * @readonly
     * @type {string}
     */
    readonly basePath: string;
    /**
     * @readonly
     * @type {string}
     */
    readonly configPath: string;
    /**
     * @readonly
     * @type {string}
     */
    readonly envPath: string;
    /**
     * @readonly
     * @type {string}
     */
    readonly resourcePath: string;
    /**
     * @private
     * @type {boolean}
     */
    private _booted;
    /**
     * @private
     * @readonly
     * @type {Provider[]}
     */
    private readonly _providers;
    /**
     * @returns {Promise<void>}
     */
    boot(): Promise<void>;
    /**
     * @param {[provider: typeof Provider, ...others: typeof Provider[]]} providers
     * @returns {void}
     */
    register(provider: typeof Provider, ...others: (typeof Provider)[]): void;
    /**
     * @param {Request} request
     * @returns {Promise<Response>}
     */
    run(request: Request): Promise<Response>;
}
import { Container } from '#util';
import type { Provider } from '#provider';
import type { Request } from '#core';
import type { Response } from '#response';
//# sourceMappingURL=Application.d.ts.map