import type { PaginatorSettings } from "#internal/pagination";
import AbstractPaginator from "#query/AbstractPaginator";

// A page of results that knows only whether there's another after it (H69), as Laravel's Paginator: `simplePaginate()` gives one, reading a row more than a page holds to find out, with no count of all of them — for a
// table too big to count at each request, or a "next" and "previous" with no page numbers.
export default class Paginator<TItem> extends AbstractPaginator<TItem> {
  private readonly more: boolean;

  // Given more than `perPage` items, the page keeps the first `perPage` and knows there's a next one (`hasMore` says so when it's known otherwise).
  constructor(items: Iterable<TItem>, perPage: number, currentPage = 1, options: Partial<PaginatorSettings> & { hasMore?: boolean } = {}) {
    const all = [...items];

    super(all.slice(0, perPage), perPage, currentPage, options);
    this.more = options.hasMore ?? all.length > this.perPage;
  }

  hasMorePages(): boolean {
    return this.more;
  }

  through<TOther>(callback: (item: TItem, index: number) => TOther): Paginator<TOther> {
    return new Paginator(this.items.map(callback), this.perPage, this.currentPage, { ...this.settings, hasMore: this.more });
  }

  links() {
    return { first: this.firstPageUrl(), prev: this.previousPageUrl(), next: this.nextPageUrl() };
  }

  meta() {
    return { current_page: this.currentPage, from: this.from(), path: this.path, per_page: this.perPage, to: this.to() };
  }
}
