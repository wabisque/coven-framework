export default class ManaTemplate {
    /**
     * @overload
     * @param {ManaEngine} engine
     * @param {string} name
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @param {ManaEngine} engine
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw]
     */
    constructor(engine: ManaEngine, name: string, data?: Record<string, any> | undefined);
    /**
     * @overload
     * @param {ManaEngine} engine
     * @param {string} name
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @param {ManaEngine} engine
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw]
     */
    constructor(engine: ManaEngine, source: string, raw: true);
    /**
     * @overload
     * @param {ManaEngine} engine
     * @param {string} name
     * @param {Record<string, *>} [data = {}]
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {Record<string, *> | undefined} data
     * @param {true} raw
     * @returns {ManaTemplate}
     *
     * @param {ManaEngine} engine
     * @param {string} target
     * @param {Record<string, *> | true} [data]
     * @param {boolean} [raw]
     */
    constructor(engine: ManaEngine, source: string, data: Record<string, any> | undefined, raw: true);
    /**
     * @readonly
     * @type {Record<string, *>}
     */
    readonly data: Record<string, any>;
    /**
     * @readonly
     * @type {string?}
     */
    readonly name: string | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly source: string;
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @readonly
     * @type {URL | undefined}
     */
    private readonly _url;
    /**
     * @private
     * @type {ManaView | undefined}
     */
    private _view;
    /**
     * @readonly
     * @type {string}
     */
    readonly get path(): string;
    /**
     * @overload
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaAssembly}
     *
     * @param {number | ManaToken[]} [target]
     * @returns {ManaAssembly}
     */
    assemble(tokens: ManaToken[]): ManaAssembly;
    /**
     * @overload
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaAssembly}
     *
     * @param {number | ManaToken[]} [target]
     * @returns {ManaAssembly}
     */
    assemble(start?: number | undefined): ManaAssembly;
    /**
     * @overload
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     *
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
    compile(assembly: ManaAssembly): ManaRenderFunction;
    /**
     * @overload
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     *
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
    compile(start?: number | undefined): ManaRenderFunction;
    /**
     * @param {Record<string, *>} state
     * @returns {Record<string, *>}
     */
    inject(state: Record<string, any>): Record<string, any>;
    /**
     * @param {number} number
     * @returns {string}
     */
    line(number: number): string;
    /**
     * @param {number} index
     * @returns {ManaPosition}
     */
    position(index: number): ManaPosition;
    /**
     * @returns {ManaView}
     */
    render(): ManaView;
    /**
     * @param {number} [start = 0]
     * @param {RegExp?} [breakpoint = null]
     * @param {ManaBlockDirective[]} [scope]
     * @param {boolean} [bail = false]
     */
    tokenize(start?: number, breakpoint?: RegExp | null, scope?: ManaBlockDirective[], bail?: boolean): ManaToken[];
    /**
     * @param {number} index
     * @param {RegExp?} [breakpoint]
     * @param {ManaBlockDirective[]} [scope]
     * @returns {ManaToken?}
     */
    sample(index: number, breakpoint?: RegExp | null, scope?: ManaBlockDirective[]): ManaToken | null;
    /**
     * @overload
     * @param {number} index
     * @returns {ManaToken?}
     *
     * @overload
     * @param {number} index
     * @param {ManaBlockDirective[]} scope
     * @param {RegExp?} [breakpoint]
     * @returns {ManaBlockToken?}
     *
     * @param {number} index
     * @param {ManaBlockDirective[]} [scope]
     * @param {RegExp?} [breakpoint]
     * @returns {ManaToken?}
     */
    _escavate(index: number): ManaToken | null;
    /**
     * @overload
     * @param {number} index
     * @returns {ManaToken?}
     *
     * @overload
     * @param {number} index
     * @param {ManaBlockDirective[]} scope
     * @param {RegExp?} [breakpoint]
     * @returns {ManaBlockToken?}
     *
     * @param {number} index
     * @param {ManaBlockDirective[]} [scope]
     * @param {RegExp?} [breakpoint]
     * @returns {ManaToken?}
     */
    _escavate(index: number, scope: ManaBlockDirective[], breakpoint?: RegExp | null | undefined): ManaBlockToken | null;
}
import type { ManaToken } from '#~';
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaPosition } from '#~';
import { ManaView } from '#mana';
import type { ManaBlockDirective } from '#mana';
import type { ManaBlockToken } from '#~';
import type { ManaEngine } from '#mana';
//# sourceMappingURL=ManaTemplate.d.ts.map