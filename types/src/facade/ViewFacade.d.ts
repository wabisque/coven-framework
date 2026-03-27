export default class ViewFacade {
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private static readonly get _view();
    /**
     * @overload
     * @param {string} name
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaView}
     *
     * @overload
     * @param {string} source
     * @param {true} raw
     * @returns {ManaView}
     *
     * @overload
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaView}
     *
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw = false]
     * @returns {ManaView}
     */
    static render(name: string, data?: Record<string, any> | undefined): ManaView;
    /**
     * @overload
     * @param {string} name
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaView}
     *
     * @overload
     * @param {string} source
     * @param {true} raw
     * @returns {ManaView}
     *
     * @overload
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaView}
     *
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw = false]
     * @returns {ManaView}
     */
    static render(source: string, raw: true): ManaView;
    /**
     * @overload
     * @param {string} name
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaView}
     *
     * @overload
     * @param {string} source
     * @param {true} raw
     * @returns {ManaView}
     *
     * @overload
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaView}
     *
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw = false]
     * @returns {ManaView}
     */
    static render(source: string, data: Record<string, any> | undefined, raw: true): ManaView;
}
import type { ManaView } from '#mana';
//# sourceMappingURL=ViewFacade.d.ts.map