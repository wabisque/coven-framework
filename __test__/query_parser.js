function parse(query) {
  const result = Object.create(null);
  const tokens = [...new URLSearchParams(query)].map(([key, value]) => ({ key, value }));

  for (const token of tokens) {
    let scope = result;
    let key = token.key;

    if (/^[A-Za-z_$][A-Za-z\d_$]*(\[([A-Za-z_$][A-Za-z\d_$]*|0|[1-9]\d*)?\])+$/.test(token.key)) {
      const segments = token.key.slice(0, -1).split(/\]?\[/g);

      for (let index = 0; index < segments.length - 1; index++) {
        let current = segments[index];
        const next = segments[index + 1];

        if (current in scope) {
          if (typeof scope[current] == 'object' && !!scope[current]) {
            if (Array.isArray(scope[current]) && next && !/^0|[1-9]\d*$/.test(next))
              scope[current] = { ...scope[current] };

            scope = scope[current];
          } else
            scope = scope[current] = !next || /^0|[1-9]\d*$/.test(next) ? [scope[current]] : { '0': scope[current] };
        } else {
          current ||= (Array.isArray(scope) ? scope.length : Math.max(-1, ...Object.keys(scope).filter(key => /^0|[1-9]\d*$/.test(key)).map(Number)) + 1).toString();
          scope = scope[current] = !next || /^0|[1-9]\d*$/.test(next) ? [] : {};
        }
      }

      key = segments.at(-1) || (Array.isArray(scope) ? scope.length : Math.max(-1, ...Object.keys(scope).filter(key => /^0|[1-9]\d*$/.test(key)).map(Number)) + 1).toString();
    }

    if (key in scope) {
      if (typeof scope[key] == 'object' && !!scope[key]) {
        const subkey = (Array.isArray(scope[key]) ? scope[key].length : Math.max(-1, ...Object.keys(scope[key]).filter(key => /^0|[1-9]\d*$/.test(key)).map(Number)) + 1);

        scope[key][subkey] = token.value;
      } else
        scope[key] = [scope[key], token.value];
    } else
      scope[key] = token.value;
  }

  return result;
}

const tests = [
  'a=1',
  'a=1&b=2',
  'a=1&a=2',
  'a=1&a=2&b=3',
  'a[]=1',
  'a[foo]=bar',
  'a[foo]=bar&a[foo][bar]=baz',
  'a[foo]=bar&a[foo][]=barred&a[foo][bar]=baz',
  'a[1]=bar&a[2]=baz',
  'a[1]=foo&a[2]=bar&a[]=baz',
  'a[1]=foo&a[]=bar&a[2]=baz',
];

for (const test of tests) {
  console.log(`[${test}]:`, parse(test));
  console.log('='.repeat(36));
}
