# @coven-js/pdf

PDF documents, written by Coven itself with nothing installed: a builder, and HTML with CSS, laid out on pages the same way. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
const pdf = Pdf.document({ title: "Invoice INV-0001" })
  .footer("Page {page} of {pages}")
  .heading("Invoice INV-0001")
  .table({ columns, rows, zebra: true });

return Response.download(pdf.toBuffer(), "INV-0001.pdf");

Pdf.html("<h1>Invoice</h1><table>…</table>");     // HTML and CSS
```

- Standard fonts (Helvetica, Times, Courier) cost nothing; a TrueType font registered with `registerFont()` is embedded in part, for ɛ, ɔ, ŋ and other scripts.
- JPEG and PNG pictures; links; headers and footers; tables whose heading repeats on each page; lists; boxes; page breaks.
- HTML is read as a subset: see the README for which, and what isn't. Pictures and `@font-face` fonts in HTML are never fetched or read from disk unless the app's `resolveImage` or `resolveFont` gives them (or they're `data:` addresses). Flex rows, grids and floats are supported as rows of a table: no `flex-wrap`, no text running round a float.

See [PDF](../coven/README.md#pdf) for more.
