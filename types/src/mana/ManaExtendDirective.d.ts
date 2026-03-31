export default class ManaExtendDirective extends ManaPieceDirective {
    /**
     * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
     */
    constructor(options?: Pick<ManaDirectiveOptions, "priority">);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaExtendToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaExtendToken | null;
}
import { ManaPieceDirective } from '#mana';
import type { ManaTemplate } from '#~';
import type { ManaPieceContext } from '#~';
import type { FiniteAutomaton } from '#~';
import type { ManaExtendToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaExtendDirective.d.ts.map