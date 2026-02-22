export default class HttpServer {
    /**
     * @param {Application} app
     */
    constructor(app: Application);
    /**
     * @private
     * @readonly
     * @type {Application}
     */
    private readonly _app;
    /**
     * @private
     * @readonly
     * @type {Server}
     */
    private readonly _server;
    /**
     * @param {number} port
     * @param {() => void} [callback]
     * @returns {void}
     */
    listen(port: number, callback?: () => void): void;
}
import type Application from '#core/Application.js';
//# sourceMappingURL=HttpServer.d.ts.map