export default class ManaAppendChunkDirective extends ManaChunkDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaAppendToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaAppendToken | null;
}
import { ManaChunkDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaChunkContext } from '#~';
import type { FiniteAutomaton } from '#util';
import type { ManaAppendToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaAppendChunkDirective.d.ts.map