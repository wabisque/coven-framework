export default class RouteSignatureParser {
    /**
     * @param {string} source
     * @returns {RegExp}
     */
    static parse(source: string): RegExp;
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
    parse(): RegExp;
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