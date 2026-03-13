export default class ManaEngine {
    /**
     * @param {string} path
     * @param {number} maxTimeout
     */
    constructor(path: string, maxTimeout?: number);
    /**
     * @readonly
     * @type {number}
     */
    readonly maxTimeout: number;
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
     * @overload
     * @param {string} template
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @param {string|ManaToken[]} source
     * @returns {ManaAssembly}
     */
    assemble(template: string): ManaAssembly;
    /**
     * @overload
     * @param {string} template
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @param {string|ManaToken[]} source
     * @returns {ManaAssembly}
     */
    assemble(tokens: ManaToken[]): ManaAssembly;
    /**
     * @overload
     * @param {string} template
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {ManaAssembly} assembly
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaRenderFunction}
     *
     * @param {string|ManaAssembly} source
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaRenderFunction}
     */
    compile(template: string, data?: Record<string, any> | undefined): ManaRenderFunction;
    /**
     * @overload
     * @param {string} template
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {ManaAssembly} assembly
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaRenderFunction}
     *
     * @param {string|ManaAssembly} source
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaRenderFunction}
     */
    compile(assembly: ManaAssembly, data?: Record<string, any> | undefined): ManaRenderFunction;
    /**
     * @param {[directive: ManaDirective, ...others: ManaDirective[]]} directives
     */
    extend(directive: ManaDirective, ...others: ManaDirective[]): void;
    /**
     * @param {Record<string, *>} data
     * @returns {Record<string, *>}
     */
    inject(data: Record<string, any>): Record<string, any>;
    /**
     * @param {string} path
     * @returns {string}
     */
    load(path: string): string;
    /**
     * @param {Record<string, *>} dependencies
     * @returns {void}
     */
    provide(dependencies: Record<string, any>): void;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @param {string} source
     * @param {Record<string, *> | true} [data = {}]
     * @param {boolean} [raw = false]
     * @returns {Promise<string>}
     */
    render(path: string, data?: Record<string, any> | undefined): Promise<string>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @param {string} source
     * @param {Record<string, *> | true} [data = {}]
     * @param {boolean} [raw = false]
     * @returns {Promise<string>}
     */
    render(template: string, raw: true): Promise<string>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<string>}
     *
     * @param {string} source
     * @param {Record<string, *> | true} [data = {}]
     * @param {boolean} [raw = false]
     * @returns {Promise<string>}
     */
    render(template: string, data: Record<string, any> | undefined, raw: true): Promise<string>;
    /**
     * @param {string} template
     * @param {RegExp?} [breakpoint]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @param {boolean} [bail]
     * @return {ManaToken[]}
     */
    tokenize(template: string, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]], bail?: boolean): ManaToken[];
    /**
     * @param {string} source
     * @param {number} index
     * @param {RegExp?} [breakpoint]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @returns {ManaToken?}
     */
    try(source: string, index: number, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]]): ManaToken | null;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @param {string} source
     * @param {Record<string, *> | true} [data = {}]
     * @param {boolean} [raw = false]
     * @returns {Promise<ManaView>}
     */
    view(path: string, data?: Record<string, any> | undefined): Promise<ManaView>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @param {string} source
     * @param {Record<string, *> | true} [data = {}]
     * @param {boolean} [raw = false]
     * @returns {Promise<ManaView>}
     */
    view(template: string, raw: true): Promise<ManaView>;
    /**
     * @overload
     * @param {string} path
     * @param {Record<string, *>} [data = {}]
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @overload
     * @param {string} template
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {Promise<ManaView>}
     *
     * @param {string} source
     * @param {Record<string, *> | true} [data = {}]
     * @param {boolean} [raw = false]
     * @returns {Promise<ManaView>}
     */
    view(template: string, data: Record<string, any> | undefined, raw: true): Promise<ManaView>;
    /**
     * @param {string} source
     * @param {number} index
     * @param {RegExp?} [breakpoint]
     * @param {ManaDirective[]} [scope]
     * @returns {ManaToken?}
     */
    _resolve(source: string, index: number, breakpoint?: RegExp | null, scope?: ManaDirective[]): ManaToken | null;
}
import type { ManaAssembly } from '#~';
import type { ManaToken } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaDirective } from '#mana';
import type { ManaBlockDirective } from '#mana';
import { ManaView } from '#mana';
//# sourceMappingURL=ManaEngine.d.ts.map