export default class ManaBlockDirective extends ManaChunkDirective {
    /**
     * @param {string} tab
     * @param {Pick<ManaDirectiveOptions, 'priority' | 'format' | 'embedded' | 'directives' | 'ignore'>} [options = {}]
     */
    constructor(tab: string, options?: Pick<ManaDirectiveOptions, "priority" | "format" | "embedded" | "directives" | "ignore">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaBlockToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaBlockToken | null;
    /**
     * @private
     * @param {string} format
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaCodeSegment[]}
     */
    private _extract;
}
import { ManaChunkDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import { FiniteAutomaton } from '#util';
import type { ManaChunkContext } from '#~';
import type { ManaBlockToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaBlockDirective.d.ts.map