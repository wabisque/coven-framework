// A path with a query added to it (H50): names in the order given, a value that's null or undefined left out, an array as a name repeated (`ids=1&ids=2`),
// the path's own query kept before them.
export function withQuery(path: string, query: Readonly<Record<string, unknown>>): string {
  const url = new URL(path, "http://localhost");

  for(const [name, value] of Object.entries(query))
    for(const each of Array.isArray(value) ? value : [value])
      if(each !== null && each !== undefined)
        url.searchParams.append(name, String(each));

  return `${url.pathname}${url.search}${url.hash}`;
}

// A path with an address in front of it: `https://school.test/` and `/exports` make `https://school.test/exports` (a path of the address's own, `https://school.test/api`, is kept).
export function withBase(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
