import type { PaginatorSettings } from "#internal/pagination";
import AbstractPaginator from "#query/AbstractPaginator";

// A page of results, with how many there are in all (H69), as Laravel's LengthAwarePaginator: `paginate()` gives one, and it can say how many pages there are and link to the last. It costs a query for the count
// (`simplePaginate()` doesn't make one).
//
//   const page = await Student.query().orderBy("name").paginate(20);
//   page.items; page.total; page.lastPage; page.nextPageUrl();
export default class LengthAwarePaginator<TItem> extends AbstractPaginator<TItem> {
  readonly total: number;
  readonly lastPage: number;

  constructor(items: Iterable<TItem>, total: number, perPage: number, currentPage = 1, options: Partial<PaginatorSettings> = {}) {
    super(items, perPage, currentPage, options);

    if(!Number.isSafeInteger(total) || total < 0)
      throw new RangeError(`A paginator's total is a whole number from 0; it was ${total}.`);

    this.total = total;
    this.lastPage = Math.max(Math.ceil(total / this.perPage), 1);
  }

  hasMorePages(): boolean {
    return this.currentPage < this.lastPage;
  }

  lastPageUrl(): string {
    return this.url(this.lastPage);
  }

  through<TOther>(callback: (item: TItem, index: number) => TOther): LengthAwarePaginator<TOther> {
    return new LengthAwarePaginator(this.items.map(callback), this.total, this.perPage, this.currentPage, this.settings);
  }

  links() {
    return { first: this.firstPageUrl(), last: this.lastPageUrl(), prev: this.previousPageUrl(), next: this.nextPageUrl() };
  }

  meta() {
    return { current_page: this.currentPage, from: this.from(), last_page: this.lastPage, path: this.path, per_page: this.perPage, to: this.to(), total: this.total };
  }
}
