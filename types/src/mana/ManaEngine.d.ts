export default class ManaEngine {
    /**
     * @param {ManaEngineOptions} options
     */
    constructor(options: ManaEngineOptions);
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
     * @private
     * @readonly
     * @type {ManaCacheManager}
     */
    private readonly _registry;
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
     * @overload
     * @param {Record<string, *>} dependency
     * @returns {void}
     *
     * @overload
     * @param {string} name
     * @param {*} value
     * @returns {void}
     *
     * @param {[Record<string, *> | string, _?: *]} args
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
     * @param {[Record<string, *> | string, _?: *]} args
     * @returns {void}
     */
    provide(name: string, value: any): void;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     * @returns {ManaView}
     */
    render(source: string, options?: ManaTemplateOptions): ManaView;
    /**
     * @param {string} name
     * @returns {string}
     */
    resolve(name: string): string;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options = {}]
     * @returns {ManaTemplate}
     */
    template(source: string, options?: ManaTemplateOptions): ManaTemplate;
    /**
     * @param {ManaDirective[]} directives
     * @returns {void}
     */
    use(...directives: ManaDirective[]): void;
    /**
     * @param {ManaDirective} directive
     * @returns {boolean}
     */
    uses(directive: ManaDirective): boolean;
}
import type { ManaDirective } from '#mana';
import type { ManaTemplateOptions } from '#~';
import type { ManaView } from '#mana';
import { ManaTemplate } from '#mana';
import type { ManaEngineOptions } from '#~';
//# sourceMappingURL=ManaEngine.d.ts.map