import type { ManaTemplateOptions } from '#!';
import { getApp } from '#internal/app.js';
import { ManaEngine, type ManaView } from '#!/mana/index.js';

export default class ViewFacade {
  private static get view(): ManaEngine {
    return getApp().make(ManaEngine);
  }

  static render(source: string, options?: ManaTemplateOptions): ManaView {
    return this.view.render(source, options);
  }
}
