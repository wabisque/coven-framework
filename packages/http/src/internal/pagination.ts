import { setPaginationRequest } from "@coven-js/database/internal/pagination";
import { currentRequest } from "#internal/http";

// A paginator (H69) finds the page asked for, and the path and query string its links keep, in the request being answered — the kernel's async context, as `request()` finds it. @coven-js/database is below this package, so
// it's told how as this package loads.
setPaginationRequest(() => {
  const current = currentRequest();

  return current ? { path: current.request.path, query: current.request.query() } : null;
});
