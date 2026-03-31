export default class ManaPhraseDirective extends ManaPieceDirective {
    /**
     * @override
     * @param {ManaTemplate} template
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaPhraseToken?}
     */
    override _assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaPhraseToken | null;
    /**
     * @private
     * @param {string} format
     * @param {FiniteAutomaton<ManaPieceContext>} automaton
     * @returns {ManaCodeSegment[]}
     */
    private _extract;
}
import { ManaPieceDirective } from '#mana';
import type { ManaTemplate } from '#~';
import { FiniteAutomaton } from '#util';
import type { ManaPieceContext } from '#~';
import type { ManaPhraseToken } from '#~';
//# sourceMappingURL=ManaPhraseDirective.d.ts.map