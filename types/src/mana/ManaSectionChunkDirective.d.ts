export default class ManaSectionChunkDirective extends ManaChunkDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaSectionToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaSectionToken | null;
}
import { ManaChunkDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaChunkContext } from '#~';
import type { FiniteAutomaton } from '#util';
import type { ManaSectionToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaSectionChunkDirective.d.ts.map