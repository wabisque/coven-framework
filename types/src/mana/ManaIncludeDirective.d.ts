export default class ManaIncludeDirective extends ManaPieceDirective {
    /**
     * @param {ManaDirectiveOptions} [options = {}]
     */
    constructor(options?: ManaDirectiveOptions);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaIncludeToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaIncludeToken | null;
}
import { ManaPieceDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaPieceContext } from '#~';
import type { FiniteAutomaton } from '#util';
import type { ManaIncludeToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaIncludeDirective.d.ts.map