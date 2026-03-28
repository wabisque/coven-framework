export default class ViewFacade {
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private static readonly get _view();
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     * @returns {ManaView}
     */
    static render(source: string, options?: ManaTemplateOptions): ManaView;
}
import type { ManaTemplateOptions } from '#~';
import type { ManaView } from '#mana';
//# sourceMappingURL=ViewFacade.d.ts.map