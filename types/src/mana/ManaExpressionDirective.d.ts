export default class ManaExpressionDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     * @type {Readonly<Record<string, string>>}
     */
    static readonly BRACE_ENDS: Readonly<Record<string, string>>;
    /**
     * @param {`{${string}`} tab
     * @param {`${string}}`} cap
     * @param {number} [level]
     * @param {(value: *) => string | Promise<string>} [sanitizer]
     * @param {boolean} [mute = false]
     */
    constructor(tab: `{${string}`, cap: `${string}}`, level?: number, sanitizer?: (value: any) => string | Promise<string>, mute?: boolean);
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _mute;
    /**
     * @private
     * @readonly
     * @type {((value: *) => string | Promise<string>) | undefined}
     */
    private readonly _sanitizer;
}
import ManaDirective from '#mana/ManaDirective.js';
//# sourceMappingURL=ManaExpressionDirective.d.ts.map