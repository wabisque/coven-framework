import {
  ManaBlockDirective,
  ManaEngine,
  ManaEscapeDirective,
  ManaExpressionDirective,
  ManaPhraseDirective,
} from '#mana';
import { Provider } from '#provider';
import { encodeHtmlEntities } from '#util';

export default class ViewProvider extends Provider {
  /**
   * @override
   * @returns {Promise<void>}
   */
  async boot() {
    const engine = this._app.make(ManaEngine);

    engine.extend(
      new ManaEscapeDirective(undefined, -1),

      new ManaExpressionDirective('{{--', '--}}', -1, undefined, true),
      new ManaExpressionDirective('{{', '}}', -1, encodeHtmlEntities),
      new ManaExpressionDirective('{!!', '!!}'),

      new ManaPhraseDirective('break', -1, true),
      new ManaPhraseDirective('continue', -1, true),

      new ManaBlockDirective(
        'if',
        -1,
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        [
          new ManaBlockDirective(
            'elseif',
            -1,
            true,
            undefined,
            undefined,
            (params) => `else if ${params} {`,
          ),
          new ManaBlockDirective('else', -1, false),
        ],
      ),
      new ManaBlockDirective(
        'switch',
        -1,
        true,
        true,
        true,
        undefined,
        undefined,
        [
          new ManaBlockDirective(
            'case',
            -1,
            true,
            undefined,
            undefined,
            (params) => `case ${params}: {`,
          ),
          new ManaBlockDirective(
            'default',
            -1,
            undefined,
            undefined,
            undefined,
            () => 'default: {',
          ),
        ],
      ),
      new ManaBlockDirective('for', -1, true, undefined, true),
      new ManaBlockDirective('while', -1, true, undefined, true),
      new ManaBlockDirective(
        'dowhile',
        -1,
        true,
        undefined,
        true,
        () => `do {`,
        (params) => `} while ${params};`,
      ),
    );
  }

  /**
   * @override
   * @returns {void}
   */
  register() {
    this._app.singleton(
      ManaEngine,
      (app) => new ManaEngine(new URL('views/', app.resourcePath).href),
    );
  }
}
