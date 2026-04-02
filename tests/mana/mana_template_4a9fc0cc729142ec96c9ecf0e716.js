let $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 = [];
let $extension_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55;

function $yield_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55(name, fallback = '') {
  if (!Object.hasOwn($sections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55, name))
    return $helpers_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.stringify(fallback);

  return $sections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name].reduce((carry, section) => () => section(carry), $subsections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name])();
}

function $stack_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55(name) {
  if (!Object.hasOwn($inserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55, name) && !Object.hasOwn($subinserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55, name))
    return '';

  return ($inserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name]?.prepends?.flat()?.join('') ?? '')
    + ($subinserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name]?.prepends?.join('') ?? '')
    + ($subinserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name]?.appends?.join('') ?? '')
    + ($inserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name]?.appends?.flat()?.join('') ?? '');
}

function $echo(value, decorator = undefined) {
  $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.push(decorator
    ? decorator($helpers_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.stringify(value))
    : $helpers_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.stringify(value));
}

$extension_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 ??= ['base'];
$echo("\n\n");

$subsections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55['title'] = (() => {
  let $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55;

  return () => ($buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 ??= $helpers_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.stringify('Test Mana Template'));
})();

$echo("\n\n");

$subsections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55['content'] = (() => {
  let $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55;

  return $parent_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 => {
    $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 ??= (() => {
      let $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 = [];

      function $echo(value, decorator = undefined) {
        $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.push(decorator
          ? decorator($helpers_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.stringify(value))
          : $helpers_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.stringify(value));
      }

      $echo("\n  ");
      $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.push({ __kind__: 'parent' });
      $echo("\n  ");
      $echo("\n  <h1>");
      $echo(message, $decorators_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[0]);
      $echo("</h1>\n\n  ");

      function b(value) {
        return value * 4;
      }

      let a = b(2);

      $echo("\n\n  <p>");
      $echo('<img src="" onerror="console.log()">', $decorators_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[1]);
      $echo("</p>\n\n  <p>");
      $echo('<img src="" onerror="console.log()">');
      $echo("</p>\n  @@\n\n  <p>");
      $echo("{!! $escape('<img src=\"\" onerror=\"console.log()\">') !!}");
      $echo("</p>\n\n  ");

      if (a > 15) {
        $echo("\n    Hello world! If statement here!\n\n    ");

        if (true) {
          $echo("\n    Hello world! Inner If statement here!\n    ");
        }

        $echo("\n  ");
      }
      else if (a > 3) {
        $echo("\n    Hello world! Elseif sub-statement here!\n\n    ");

        if (true) {
          $echo("\n    Hello world! Inner If statement in elseif here!\n    ");
        }

        $echo("\n    Hello world! Else sub-statement here!\n  ");
      }

      $echo("\n\n  ");
      $echo($template_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.include('quote', { data: { code: 12345 } }));
      $echo("\n\n  ");
      $echo("@include('test')");
      $echo("\n\n  ");

      main: for (let i = 1; i <= 10; i++) {
        $echo("\n\n    Iteration ");
        $echo(i, $decorators_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[2]);
        $echo("\n\n    ");

        for (let j = 1; j <= 10; j++) {
          $echo("\n      Inner ");
          $echo(j, $decorators_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[3]);
          $echo(" \n      ");

          if (i > 5 && i == j) {
            $echo("\n\n        ");
            break main;
            $echo("\n      ");
          }

          $echo("\n    ");
        }

        $echo("\n  ");
      }

      $echo("\n");

      return $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55;
    })();

    let $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 = '';

    for (const segment of $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55) {
      if (typeof segment == 'object' && segment) {
        if (segment.__kind__ == 'parent')
          $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 += $parent_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55?.() ?? '';
      } else
        $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 += segment;
    }

    return $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55;
  }
})();

$echo("\n");

if ($extension_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55) {
  const options = { sections: {}, inserts: {} };

  for (const name in $sections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55)
    options.sections[name] = [...$sections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name]];

  for (const name in $subsections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55)
    (options.sections[name] ??= []).unshift($subsections_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name]);

  for (const name in $inserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55)
    options.inserts[name] = { appends: [...$inserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name].appends], prepends: [...$inserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name].prepends] };

  for (const name in $subinserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55) {
    options.inserts[name] ??= { appends: [], prepends: [] };
    options.inserts[name].appends.push(...$subinserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name].appends);
    options.inserts[name].prepends.unshift(...$subinserts_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[name].prepends);
  }

  $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 = [$template_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55.extend($extension_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[0], { ...$extension_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55[1], ...options })];
}

let $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 = '';

for (const segment of $buffer_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55) {
  if (typeof segment == 'object' && segment) {
    if (segment.__kind__ == 'yield')
      $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 += $yield_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55(...segment.args);
    else if (segment.__kind__ == 'stack')
      $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 += $stack_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55(...segment.args);
  } else
    $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55 += segment;
}

return $output_38d798b5a02d4eddbcfa6fe9dfcd6738ad786c2e8c08fdd3890c85c28bd5bc55;
