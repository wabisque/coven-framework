# @coven-js/validation

Coven's validation: Laravel's rules and messages, `validate(data, rules)` and `Validator`, and the validated
data typed from the rule strings. Requests have it as `request.validate(rules)`, and form requests as the class
they extend (`FormRequest.rules({ … })`). Apps install
[`@coven-js/coven`](../coven/README.md), which has it.

For uploaded files (`@coven-js/http`'s `UploadedFile`, which this package knows only as something with a `size`, a `type`, a `width`
and `height`, and an `extension()`) it has `file`, `image` (not SVG unless `image:allow_svg`), `mimes`, `mimetypes`, `extensions` and
`dimensions`, and `max`, `min`, `size` and `between` count a file's kilobytes. A file's kind is the one its bytes say, never the client's;
a validated `file` is an `UploadedFile` in the data's type.
