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
     * @template {Provider} [TProvider = *]
     *
     * @param {new (...args: [app: Application, ...*]) => TProvider} provider
     * @param {ConstructorParameters<provider> extends [*, ...infer IRest] ? IRest : never} args
     * @returns {void}
     */
    register<TProvider extends Provider = any>(provider: new (...args: [app: Application, ...any]) => TProvider, ...args: ConstructorParameters<new (app: Application, ...args: any[]) => TProvider> extends [any, ...infer IRest] ? IRest : never): void;
    /**
     * @param {Request} request
     * @returns {Promise<Response>}
     */
    run(request: Request): Promise<Response>;
}
import Container from '#util/Container.js';
import type Provider from '#provider/Provider.js';
import type Request from '#core/Request.js';
import type Response from '#core/Response.js';
//# sourceMappingURL=Application.d.ts.map