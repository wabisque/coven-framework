import { ManaBlockDirective, ManaEngine, ManaEscapeDirective, ManaExpressionDirective, ManaIncludeDirective, ManaPhraseDirective } from '#mana';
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
      new ManaEscapeDirective({ priority: -1 }),
      // EXPRESSION
      new ManaExpressionDirective('{{--', '--}}', { priority: -1, mute: true }),
      new ManaExpressionDirective('{{', '}}', { priority: -1, sanitizer: encodeHtmlEntities }),
      new ManaExpressionDirective('{!!', '!!}'),
      // PHRASE
      new ManaPhraseDirective('break', { priority: -1 }),
      new ManaPhraseDirective('continue', { priority: -1 }),
      // BLOCK
      new ManaBlockDirective('if', {
        priority: -1,
        directives: [
          new ManaBlockDirective('elseif', { priority: -1, format: '{h:else if}{p}' }),
          new ManaBlockDirective('else', { priority: -1, format: '{h}' }),
        ],
      }),
      new ManaBlockDirective('switch', {
        priority: -1,
        format: '{l}{h}{p}',
        embedded: true,
        directives: [
          new ManaBlockDirective('case', { priority: -1, format: '{h}{p^}{c}' }),
          new ManaBlockDirective('default', { priority: -1, format: '{h}{c}' }),
        ],
      }),
      new ManaBlockDirective('for', { priority: -1, format: '{l}{h}{p}' }),
      new ManaBlockDirective('while', { priority: -1, format: '{l}{h}{p}' }),
      new ManaBlockDirective('dowhile', { priority: -1, format: '{l}{h:do}|{t:while}{p}' }),
      // INCLUDE
      new ManaIncludeDirective({ priority: -1 }),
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
