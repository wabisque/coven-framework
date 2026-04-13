import { ManaAppendChunkDirective, ManaAppendPieceDirective, ManaBreakPhraseDirective, ManaCommentExpressionDirective, ManaContinuePhraseDirective, ManaDowhileBlockDirective, ManaEngine, ManaEscapeDirective, ManaExtendDirective, ManaForBlockDirective, ManaIfBlockDirective, ManaIncludeDirective, ManaPrependChunkDirective, ManaPrependPieceDirective, ManaSafeExpressionDirective, ManaScriptDirective, ManaSectionChunkDirective, ManaSectionPieceDirective, ManaStackDirective, ManaSwitchBlockDirective, ManaUnsafeExpressionDirective, ManaWhileBlockDirective, ManaYieldDirective } from '#mana';
import { Provider } from '#provider';
import { config, env } from '#util/helpers.js';

export default class ViewProvider extends Provider {
  /**
   * @override
   * @returns {Promise<void>}
   */
  async boot() {
    const engine = this._app.make(ManaEngine);

    engine.use(
      new ManaEscapeDirective({ priority: -1 }),
      new ManaCommentExpressionDirective({ priority: -1 }),
      new ManaSafeExpressionDirective({ priority: -1 }),
      new ManaUnsafeExpressionDirective({ priority: -1 }),
      new ManaBreakPhraseDirective({ priority: -1 }),
      new ManaContinuePhraseDirective({ priority: -1 }),
      new ManaIncludeDirective({ priority: -1 }),
      new ManaExtendDirective({ priority: -1 }),
      new ManaForBlockDirective({ priority: -1 }),
      new ManaIfBlockDirective({ priority: -1 }),
      new ManaSwitchBlockDirective({ priority: -1 }),
      new ManaWhileBlockDirective({ priority: -1 }),
      new ManaDowhileBlockDirective({ priority: -1 }),
      new ManaScriptDirective({ priority: -1 }),
      new ManaSectionPieceDirective({ priority: -1 }),
      new ManaSectionChunkDirective({ priority: -1 }),
      new ManaYieldDirective({ priority: -1 }),
      new ManaAppendPieceDirective({ priority: -1 }),
      new ManaAppendChunkDirective({ priority: -1 }),
      new ManaPrependPieceDirective({ priority: -1 }),
      new ManaPrependChunkDirective({ priority: -1 }),
      new ManaStackDirective({ priority: -1 }),
    );

    engine.provide({
      config,
      env,
    })
  }

  /**
   * @override
   * @returns {void}
   */
  register() {
    this._app.singleton(ManaEngine, (app) => new ManaEngine({ path: new URL('views/', app.resourcePath).href }));
  }
}
