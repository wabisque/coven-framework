export default class ManaEngine {
    /**
     * @param {string} path
     */
    constructor(path: string);
    /**
     * @private
     * @readonly
     * @type {Record<string, *>}
     */
    private readonly _dependencies;
    /**
     * @private
     * @readonly
     * @type {ManaDirective[]}
     */
    private readonly _directives;
    /**
     * @private
     * @readonly
     * @type {string}
     */
    private readonly _path;
    /**
     * @readonly
     * @type {Record<string, *>}
     */
    readonly get dependencies(): Record<string, any>;
    /**
     * @readonly
     * @type {ManaDirective[]}
     */
    readonly get directives(): ManaDirective[];
    /**
     * @param {ManaDirective[]} directives
     * @returns {void}
     */
    extend(...directives: ManaDirective[]): void;
    /**
     * @overload
     * @param {Record<string, *>} dependency
     * @returns {void}
     *
     * @overload
     * @param {string} name
     * @param {*} value
     * @returns {void}
     *
     * @param {*[]} args
     * @returns {void}
     */
    provide(dependency: Record<string, any>): void;
    /**
     * @overload
     * @param {Record<string, *>} dependency
     * @returns {void}
     *
     * @overload
     * @param {string} name
     * @param {*} value
     * @returns {void}
     *
     * @param {*[]} args
     * @returns {void}
     */
    provide(name: string, value: any): void;
    /**
     * @param {string} name
     * @returns {URL}
     */
    resolve(name: string): URL;
    /**
     * @overload
     * @param {string} name
     * @param {Record<string, *>} [data]
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {string} source
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw]
     * @returns {ManaTemplate}
     */
    template(name: string, data?: Record<string, any> | undefined): ManaTemplate;
    /**
     * @overload
     * @param {string} name
     * @param {Record<string, *>} [data]
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {string} source
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw]
     * @returns {ManaTemplate}
     */
    template(source: string, raw: true): ManaTemplate;
    /**
     * @overload
     * @param {string} name
     * @param {Record<string, *>} [data]
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {string} source
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw]
     * @returns {ManaTemplate}
     */
    template(source: string, data: Record<string, any> | undefined, raw: true): ManaTemplate;
}
import type { ManaDirective } from '#mana';
import { ManaTemplate } from '#mana';
//# sourceMappingURL=ManaEngine.d.ts.map