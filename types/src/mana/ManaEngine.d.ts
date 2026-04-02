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
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     * @returns {ManaTemplate}
     */
    template(source: string, options?: ManaTemplateOptions): ManaTemplate;
    /**
     * @param {ManaDirective} directive
     * @returns {boolean}
     */
    uses(directive: ManaDirective): boolean;
}
import type { ManaDirective } from '#mana';
import type { ManaTemplateOptions } from '#~';
import { ManaTemplate } from '#mana';
//# sourceMappingURL=ManaEngine.d.ts.map