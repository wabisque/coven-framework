// @ts-check

import { createHash } from 'node:crypto';
import { generateHash, stringify } from '#internal/mana.js';
import { ManaEscapeDirective, ManaEngine, ManaIncludeDirective, ManaScriptDirective, ManaExtendDirective, ManaCommentExpressionDirective, ManaSafeExpressionDirective, ManaUnsafeExpressionDirective, ManaBreakPhraseDirective, ManaContinuePhraseDirective, ManaIfBlockDirective, ManaSwitchBlockDirective, ManaForBlockDirective, ManaWhileBlockDirective, ManaDowhileBlockDirective, ManaSectionPieceDirective, ManaSectionChunkDirective, ManaYieldDirective, ManaAppendPieceDirective, ManaAppendChunkDirective, ManaStackDirective, ManaPrependPieceDirective, ManaPrependChunkDirective } from '#mana';
import { encodeHtmlEntities } from '#util';

const engine = new ManaEngine({
  viewPath: new URL('views/', import.meta.url).href,
  cachePath: new URL('cache/', import.meta.url).href,
});

engine.use(
  new ManaEscapeDirective({ priority: -1 }),
  new ManaCommentExpressionDirective({ priority: -1 }),
  new ManaSafeExpressionDirective({ priority: -1 }),
  new ManaUnsafeExpressionDirective({ priority: -1 }),
  new ManaBreakPhraseDirective({ priority: -1 }),
  new ManaContinuePhraseDirective({ priority: -1 }),
  new ManaExtendDirective({ priority: -1 }),
  new ManaIncludeDirective({ priority: -1 }),
  new ManaForBlockDirective({ priority: -1 }),
  new ManaIfBlockDirective({ priority: -1 }),
  new ManaSwitchBlockDirective({ priority: -1 }),
  new ManaWhileBlockDirective({ priority: -1 }),
  new ManaDowhileBlockDirective({ priority: -1 }),
  new ManaScriptDirective({ priority: -1 }),
  new ManaYieldDirective({ priority: -1 }),
  new ManaSectionPieceDirective({ priority: -1 }),
  new ManaSectionChunkDirective({ priority: -1 }),
  new ManaStackDirective({ priority: -1 }),
  new ManaAppendPieceDirective({ priority: -1 }),
  new ManaAppendChunkDirective({ priority: -1 }),
  new ManaPrependPieceDirective({ priority: -1 }),
  new ManaPrependChunkDirective({ priority: -1 }),
);
engine.provide({
  $convert: (/** @type {*} */ value) => stringify(value),
  $escape: (/** @type {*} */ value) => encodeHtmlEntities(value),
  $sanitize: (/** @type {*} */ value) => encodeHtmlEntities(stringify(value)),
});

const data = {
  title: 'My Mana Document',
  message: 'Hello World!',
};

const template = engine.template('test', { data });
// console.log(template.assemble().code);
const view = template.render();

console.log(view.assembly.code);
console.log('='.repeat(75));
console.log(view.output);

process.exit(0);
