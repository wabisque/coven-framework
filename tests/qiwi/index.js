import QiwiTokenizer from '#qiwi/QiwiTokenizer.js';

const queries = [
  '',
  '&',
  'a',
  'a&',
  'a=1',
  'a=1&b',
  'a=1&b=',
  'a=1&b=2',
  'a=1&b=2',
  'a[][b][][c][]=1',
];

for (const query of queries) {
  console.log(`[${query}]:`, new QiwiTokenizer(query).tokenize());
  console.log('='.repeat(50));
}

