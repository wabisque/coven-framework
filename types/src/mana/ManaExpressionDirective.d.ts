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
     * @param {number} [priority]
     * @param {(value: *) => string | Promise<string>} [sanitizer]
     * @param {boolean} [mute = false]
     */
    constructor(tab: `{${string}`, cap: `${string}}`, priority?: number, sanitizer?: (value: any) => string | Promise<string>, mute?: boolean);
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
import { ManaDirective } from '#mana';
//# sourceMappingURL=ManaExpressionDirective.d.ts.map