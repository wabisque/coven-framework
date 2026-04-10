export default class ManaScriptDirective extends ManaChunkDirective {
    /**
     * @param {ManaDirectiveOptions} [options = {}]
     */
    constructor(options?: ManaDirectiveOptions);
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaChunkContext>} automaton
     * @returns {ManaScriptToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaChunkContext>): ManaScriptToken | null;
}
import { ManaChunkDirective } from '#mana';
import type { ManaTemplate } from '#mana';
import { FiniteAutomaton } from '#util';
import type { ManaChunkContext } from '#~';
import type { ManaScriptToken } from '#~';
import type { ManaDirectiveOptions } from '#~';
//# sourceMappingURL=ManaScriptDirective.d.ts.map