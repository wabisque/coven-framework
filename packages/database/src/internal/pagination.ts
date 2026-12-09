// What a paginator needs that isn't in a query (H69): the page asked for and the address its links are made from, which only a request knows — so @coven-js/http says how to find them (`setPaginationRequest()`, as
// AnonymousResourceCollection says how to make a collection), and a paginator asks. Outside a request, in a command or a seeder, there's none: page 1, and links with no path.
export interface PaginationRequest {
  // The request's path, with no query string.
  readonly path: string;
  // Its query string's values (a key given more than once is a list).
  readonly query: Readonly<Record<string, string | readonly string[]>>;
}

export interface PaginatorSettings {
  readonly path: string;
  readonly query: Readonly<Record<string, string | readonly string[]>>;
  readonly pageName: string;
}

let findRequest: (() => PaginationRequest | null) | null = null;

export function setPaginationRequest(finder: () => PaginationRequest | null) {
  findRequest = finder;
}

export function paginationRequest(): PaginationRequest | null {
  return findRequest?.() ?? null;
}

// The page a user asked for: a whole number from 1 that is safe to count with, else 1. It's what a person typed into an address (`?page=abc`, `0`, `-1`, `2.5`, `1e20`, `page[]=1`), so it's never an error.
export function cleanPage(value: unknown): number {
  if(typeof value == "number")
    return Number.isSafeInteger(value) && value >= 1 ? value : 1;

  if(typeof value == "string" && /^[1-9][0-9]*$/.test(value)) {
    const page = Number(value);

    return Number.isSafeInteger(page) ? page : 1;
  }

  return 1;
}

// How many to a page is the developer's to say, so a bad one is an error: 0 would make a page of nothing, and a last page of Infinity.
export function cleanPerPage(value: number): number {
  if(!Number.isSafeInteger(value) || value < 1)
    throw new RangeError(`A page holds a whole number of items from 1; it was ${value}.`);

  return value;
}

// The page, and what its links are made from: what the call says, else the request's (the query string too, but for the page's own key, which each link sets), else nothing.
export function paginationOf(options: { page?: number | string; pageName?: string; path?: string; query?: Readonly<Record<string, string | readonly string[]>> | false }): { page: number } & PaginatorSettings {
  const pageName = options.pageName ?? "page";

  if(typeof pageName != "string" || pageName === "")
    throw new TypeError("A paginator's pageName is the query string's key for the page, as page.");

  const request = paginationRequest();
  const query = options.query === false ? {} : options.query ?? request?.query ?? {};
  const rest = Object.fromEntries(Object.entries(query).filter(([key]) => key != pageName));

  return { page: cleanPage(options.page ?? request?.query[pageName]), pageName, path: options.path ?? request?.path ?? "", query: rest };
}

// The address of a page: the path, the query string's other keys, and the page's key last.
export function pageUrl(settings: PaginatorSettings, page: number): string {
  const parameters = new URLSearchParams();

  for(const [key, value] of Object.entries(settings.query))
    for(const each of typeof value == "string" ? [value] : value)
      parameters.append(key, each);

  parameters.set(settings.pageName, String(page));

  return `${settings.path}?${parameters}`;
}
