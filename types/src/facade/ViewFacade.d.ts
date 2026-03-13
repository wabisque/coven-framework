export default class ViewFacade {
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private static readonly get _engine();
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data]
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @param {string} source
     * @param {Record<string, *>|true} [data]
     * @param {boolean} [raw = false]
     * @returns {Promise<string>}
     */
    static render(path: string, data?: Record<string, any> | undefined): Promise<string>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data]
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @param {string} source
     * @param {Record<string, *>|true} [data]
     * @param {boolean} [raw = false]
     * @returns {Promise<string>}
     */
    static render(template: string, data: Record<string, any> | undefined, raw: true): Promise<string>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data]
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @param {string} source
     * @param {Record<string, *>|true} [data]
     * @param {boolean} [raw = false]
     * @returns {Promise<ManaView>}
     */
    static view(path: string, data?: Record<string, any> | undefined): Promise<ManaView>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data]
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @param {string} source
     * @param {Record<string, *>|true} [data]
     * @param {boolean} [raw = false]
     * @returns {Promise<ManaView>}
     */
    static view(template: string, data: Record<string, any> | undefined, raw: true): Promise<ManaView>;
}
import type { ManaView } from '#mana';
//# sourceMappingURL=ViewFacade.d.ts.map