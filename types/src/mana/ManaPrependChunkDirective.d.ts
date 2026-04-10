export default class ManaPrependChunkDirective extends ManaChunkDirective {
    /**
     * @param {ManaDirectiveOptions} [options = {}]
     */
    constructor(options?: ManaDirectiveOptions);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaPrependToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaPrependToken | null;
}
import { ManaChunkDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import type { ManaChunkContext } from '#~';
import type { FiniteAutomaton } from '#util';
import type { ManaPrependToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaPrependChunkDirective.d.ts.map