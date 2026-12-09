import { Collection } from "@coven-js/collections";
import type { PaginatorSettings } from "#internal/pagination";
import { cleanPage, cleanPerPage, pageUrl } from "#internal/pagination";

// What a page of results is, whichever way it was counted (H69), as Laravel's AbstractPaginator: the items on it, how many are on a page, which page it is, and the addresses of the others, kept with the request's query
// string (`?search=ama&page=2`), so a link doesn't forget a filter. It's iterable over its items, and as JSON it is the answer an API gives: `{ data, links, meta }`.
export default abstract class AbstractPaginator<TItem> implements Iterable<TItem> {
  readonly items: Collection<TItem>;
  readonly perPage: number;
  readonly currentPage: number;
  readonly path: string;
  readonly pageName: string;
  protected readonly settings: PaginatorSettings;

  constructor(items: Iterable<TItem>, perPage: number, currentPage: number, options: Partial<PaginatorSettings> = {}) {
    this.perPage = cleanPerPage(perPage);
    this.currentPage = cleanPage(currentPage);
    this.settings = { path: options.path ?? "", query: options.query ?? {}, pageName: options.pageName ?? "page" };
    this.path = this.settings.path;
    this.pageName = this.settings.pageName;
    this.items = Collection.make(items);
  }

  // Whether there is a page after this one.
  abstract hasMorePages(): boolean;

  // The same page with its items made into others, as Laravel's through(): `students.through((student) => new StudentResource(student))`.
  abstract through<TOther>(callback: (item: TItem, index: number) => TOther): AbstractPaginator<TOther>;

  // What its links are: `first`, `prev` and `next` (null where there is none), and a length-aware paginator's `last`.
  abstract links(): Readonly<Record<string, string | null>>;

  // What it says about itself: its page, its size and where it starts and ends.
  abstract meta(): Readonly<Record<string, string | number | null>>;

  // The address of a page.
  url(page: number): string {
    return pageUrl(this.settings, cleanPage(page));
  }

  firstPageUrl(): string {
    return this.url(1);
  }

  previousPageUrl(): string | null {
    return this.currentPage > 1 ? this.url(this.currentPage - 1) : null;
  }

  nextPageUrl(): string | null {
    return this.hasMorePages() ? this.url(this.currentPage + 1) : null;
  }

  onFirstPage(): boolean {
    return this.currentPage <= 1;
  }

  // The number of the first item on the page, as it's counted over all the pages, or null for an empty one.
  from(): number | null {
    return this.items.length == 0 ? null : (this.currentPage - 1) * this.perPage + 1;
  }

  to(): number | null {
    const from = this.from();

    return from === null ? null : from + this.items.length - 1;
  }

  // How many items are on this page.
  count(): number {
    return this.items.length;
  }

  isEmpty(): boolean {
    return this.items.length == 0;
  }

  [Symbol.iterator](): Iterator<TItem> {
    return this.items[Symbol.iterator]();
  }

  // The answer an API gives for a page: its items under `data`, then `links` and `meta` (as Laravel's resources do, though its `meta.links` of buttons is left out).
  toJSON(): { data: Collection<TItem>; links: Readonly<Record<string, string | null>>; meta: Readonly<Record<string, string | number | null>> } {
    return { data: this.items, links: this.links(), meta: this.meta() };
  }
}
