export default class RouteSignatureParser {
    /**
     * @param {string} source
     * @returns {RegExp}
     */
    static compile(source: string): RegExp;
    /**
     * @param {string} source
     */
    constructor(source: string);
    /**
     * @private
     * @type {FiniteAutomaton<RouteSignatureParsingContext, string>}
     */
    private _automaton;
    /**
     * @returns {RegExp}
     */
    compile(): RegExp;
    /**
     * @param {RouteSignatureParsingToken[]} tokens
     * @returns {string}
     */
    _assemble(tokens: RouteSignatureParsingToken[]): string;
    /**
     * @returns {RouteSignatureParsingToken[]}
     */
    _tokenize(): RouteSignatureParsingToken[];
}
import type { RouteSignatureParsingToken } from '#~/index.js';
//# sourceMappingURL=RouteSignatureParser.d.ts.map