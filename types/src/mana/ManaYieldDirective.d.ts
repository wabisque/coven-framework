export default class ManaYieldDirective extends ManaPieceDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaYieldToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaYieldToken | null;
}
import { ManaPieceDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaPieceContext } from '#~';
import type { FiniteAutomaton } from '#util';
import type { ManaYieldToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaYieldDirective.d.ts.map