export default class ViewFacade {
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private static readonly get _view();
    /**
     * @param {string} target
     * @param {ManaTemplateOptions} [options]
     * @returns {ManaView}
     */
    static render(target: string, options?: ManaTemplateOptions): ManaView;
}
import type { ManaTemplateOptions } from '#~';
import type { ManaView } from '#mana';
//# sourceMappingURL=ViewFacade.d.ts.map