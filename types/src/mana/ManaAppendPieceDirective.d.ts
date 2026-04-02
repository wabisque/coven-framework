export default class ManaAppendPieceDirective extends ManaPieceDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaAppendToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaAppendToken | null;
}
import { ManaPieceDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaPieceContext } from '#~';
import type { FiniteAutomaton } from '#util';
import type { ManaAppendToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaAppendPieceDirective.d.ts.map