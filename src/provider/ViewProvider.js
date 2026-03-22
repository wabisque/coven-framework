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
      // ESCAPE
      new ManaEscapeDirective(undefined, -1),
      // EXPRESSION
      new ManaExpressionDirective('{{--', '--}}', -1, undefined, true),
      new ManaExpressionDirective('{{', '}}', -1, encodeHtmlEntities),
      new ManaExpressionDirective('{!!', '!!}'),
      // PHRASE
      new ManaPhraseDirective('break', -1),
      new ManaPhraseDirective('continue', -1),
      // BLOCK
      new ManaBlockDirective('if', -1, undefined, undefined, [
        new ManaBlockDirective('elseif', -1, '{h:else if}{p}'),
        new ManaBlockDirective('else', -1, '{h}'),
      ]),
      new ManaBlockDirective('switch', -1, '{l}{h}{p}', true, [
        new ManaBlockDirective('case', -1, '{h}{p^}{c}'),
        new ManaBlockDirective('default', -1, '{h}{c}'),
      ]),
      new ManaBlockDirective('for', -1, '{l}{h}{p}'),
      new ManaBlockDirective('while', -1, '{l}{h}{p}'),
      new ManaBlockDirective('dowhile', -1, '{l}{h:do}|{t:while}{p}'),
    );
  }

  /**
   * @override
   * @returns {void}
   */
  register() {
    this._app.singleton(ManaEngine, (app) => new ManaEngine(new URL('views/', app.resourcePath).href));
  }
}
