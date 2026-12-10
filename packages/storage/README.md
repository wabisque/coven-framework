# @coven-js/storage

Files for a Coven app, as Laravel's `Storage`: disks, and uploads kept privately. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package; reading an upload (`request.file()`, `UploadedFile`) is [`@coven-js/http`](../http), and the file rules (`image`, `mimes`, `dimensions`) are [`@coven-js/validation`](../validation).

```ts
import { Storage } from "@coven-js/coven";

const path = await avatar.store("avatars");                // an uploaded file: `avatars/3f9a….png`, under a random name
await Storage.put("exports/students.csv", csv);
const bytes = await Storage.get(path);
return Storage.download(path, "avatar.png");               // after your own checks: nothing serves the disk
```

The default disk is `storage/app`, private. Paths are checked (no `..`, no leading slash, no link out of the disk). `Storage.fake()` is a disk of memory for tests; an `s3` disk keeps files in a bucket (AWS, or MinIO, R2, Spaces with an `endpoint`); `Storage.extend()` adds another driver. The whole account is in the
[reference](../coven/README.md#files-uploads-and-storage).
