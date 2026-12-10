# Files: uploads, storage, PDF, Excel and CSV

Coven **receives** files a user sends (a student's photo, a scanned form), **keeps** them, and **makes** three kinds of file for you (PDF, Excel and CSV) with nothing extra to install. Every example below was run, against a project made by `coven new` with the Auth and Files options.

## Receiving a file

A form with a file is a `multipart/form-data` request: `FormData` in the browser, `<form enctype="multipart/form-data">`, `-F` in curl, "form-data" in Postman. JSON can't carry a file, so for an upload the client doesn't send JSON.

We'll give each student a photo. First a column for where it's kept:

```sh
node coven make:migration add_photo_path_to_students_table
```

```ts
await Schema.table("students", (table) => {
  table.string("photo_path").nullable();
});
// down(): table.dropColumn("photo_path");
```

```sh
node coven migrate
```

A form request says what's acceptable, as for any input ([Requests and validation](03-requests-and-validation.md)). A file has rules of its own:

```ts
// app/Http/Requests/UploadPhotoRequest.ts
import { FormRequest } from "@coven-js/coven";

// A student's photo: a picture, of at most 2 MB (`max` is in kilobytes), at least 100 pixels each way.
export default class UploadPhotoRequest extends FormRequest.rules({
  photo: "required|image|max:2048|dimensions:min_width=100,min_height=100",
}) {}
```

and the action keeps it:

```ts
// in StudentController, with `static readonly requests = { …, uploadPhoto: UploadPhotoRequest }`
import { Storage } from "@coven-js/coven";
import UploadPhotoRequest from "#app/Http/Requests/UploadPhotoRequest";

// POST /api/students/{student}/photo: a student's photo, replacing the one they had.
async uploadPhoto(request: UploadPhotoRequest, { student: id }: RouteParams<"/students/{student}/photo">) {
  const student = await Student.findOrFail(Number(id));
  const { photo } = request.validated();                  // an UploadedFile
  const previous = student.photo_path;

  await student.update({ photo_path: await photo.store("photos") });   // `photos/3f9a….png`: a name Coven makes

  if(previous)
    await Storage.delete(previous);

  return new StudentResource(student);
}
```

```ts
// routes/api.ts, beside the other student routes
Route.post("/students/{student}/photo", [StudentController, "uploadPhoto"]).name("students.photo.upload").whereNumber("student");
```

(and `has_photo: student.photo_path !== null` in `StudentResource`, so a client can tell.)

Reading a file without a form request: `request.file("photo")` is an `UploadedFile` or `null`; `request.files("photos")` is a list (a field named `photos[]` is always one); `request.hasFile("photo")`. Files are in `request.input()` and `request.all()` too, which is why `request.validate()` and form requests judge them with the other fields.

### The rules for a file

| Rule | Means |
|---|---|
| `file` | an uploaded file |
| `image` | a JPEG, PNG, GIF, BMP or WebP (**not SVG**: it can carry scripts. `image:allow_svg` if you mean it) |
| `mimes:pdf,docx` | what the file *really* is, by its bytes |
| `mimetypes:application/pdf,image/*` | the same, by type |
| `extensions:jpg,png` | the extension of the name the client gave (says nothing about the bytes: use `mimes` too) |
| `dimensions:min_width=100,ratio=1` | a picture's size: `min_width`, `max_width`, `min_height`, `max_height`, `width`, `height`, `ratio` |
| `max:2048`, `min:1`, `size:500`, `between:10,500` | **kilobytes**, as Laravel's, when the field is a file |

> **Mistake:** trusting what the client says about a file. A script named `me.png` is sent with the type `image/png` by anyone who wants it to be. Coven works out `file.type`, `file.extension()` and a picture's `file.width` and `file.height` from **the file's own bytes**, and the rules above use those: the client's name and type are only `file.name` and `file.clientType`. The name Coven keeps a file under is its own, never the client's, so a name like `../../app.ts` can't go anywhere.

## Keeping it: `Storage`

`file.store("photos")` put the file on the **default disk**, which is the folder `storage/app` (the disks are in `config/filesystems.ts`). **That folder is private: nothing serves it.** A file goes back to a user only through a route of yours, after you've checked they may have it:

```ts
// in StudentController
import { HttpError, Storage } from "@coven-js/coven";

// GET /api/students/{student}/photo
async photo(_request: Request, { student: id }: RouteParams<"/students/{student}/photo">) {
  const student = await Student.findOrFail(Number(id));

  if(student.photo_path === null)
    throw new HttpError(404, "That student has no photo.");

  return Storage.download(student.photo_path, "photo.png", { inline: true });   // shown in the browser; `inline: false` saves it
}
```

(Put a `Gate.authorise("view", student)` before it: [Who may do what](13-authorisation.md).)

`Storage` has what you'd expect of files:

```ts
await Storage.put("notes/welcome.txt", "Hello");        // text, bytes or a stream
await Storage.text("notes/welcome.txt");                 // "Hello"
await Storage.exists("notes/welcome.txt");               // true
await Storage.delete("notes/welcome.txt");
await Storage.files("photos");                           // what's in a folder
await file.storeAs("reports", "term-1.pdf");             // a name you choose, for a file you made
```

Paths are inside the disk and checked: a leading `/`, `..` or a symbolic link that leads out is an error, so a path built from something a user typed can't reach outside it.

> **Mistake:** making `storage/app` available to the web server so photos load straight from the URL. Everyone who learns a file's name can then read it, signed in or not, and "private" students' photos stop being private. Give files back through a route, as above.

> **Mistake:** forgetting the files in the backup. They're in `storage/app`, not in the database: the server's backup must include that folder ([Putting it on a server](14-deployment.md)).

`Storage.get(path)` and `Storage.download()` read the **whole file** into memory: right for photos and documents, wrong for a 2 GB backup, on any disk.

### Keeping files in S3

`storage/app` is one server's disk: a second server, or a server that's rebuilt, doesn't have it. A bucket on **S3** (or anything that speaks it: MinIO, Cloudflare R2, DigitalOcean Spaces, Backblaze B2) is outside the server. It's another disk in `config/filesystems.ts`:

```ts
// config/filesystems.ts
export default {
  default: env("FILESYSTEM_DISK", "local"),
  disks: {
    local: { driver: "local", root: "storage/app" },
    s3: {
      driver: "s3",
      bucket: env("AWS_BUCKET", ""),
      region: env("AWS_DEFAULT_REGION", "us-east-1"),         // "auto" for Cloudflare R2
      key: env("AWS_ACCESS_KEY_ID", ""),
      secret: env("AWS_SECRET_ACCESS_KEY", ""),
      // endpoint: env("AWS_ENDPOINT", ""),                  // MinIO, R2, Spaces: their address, https://…
      // root: "school-files",                               // a folder in the bucket, to share one bucket
    },
  },
};
```

Set `FILESYSTEM_DISK=s3` in `.env` and every `Storage.…` and `file.store()` in the chapter goes to the bucket, with no change to your code; `Storage.disk("s3")` names it when only some files belong there.

- **The bucket stays private**, as `storage/app` does: leave "block public access" on, and give files back through a route that has checked ([Keeping it](#keeping-it-storage)). A disk makes no links of its own to give out.
- **The key's permissions** are `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`, `s3:ListBucket` and `s3:AbortMultipartUpload` on the bucket. Nothing more.
- **A large upload goes up in parts** (`partSize`, 8 MiB), a part at a time, as it's read: it's never held whole. One that fails is abandoned. A crash can still leave parts behind, which S3 charges for: add a lifecycle rule to the bucket, "abort incomplete multipart uploads after 7 days".
- **Requests that fail on the network or with a 5xx are tried again** (`retries`, twice). A refusal (a wrong key, a policy) isn't, and says what S3 said: `StorageError` with the code `failed`. A file that isn't there is `not_found`, as on any disk.
- **A bucket has no folders.** `files("photos")` lists the keys that start with `photos/`; `deleteDirectory("photos")` deletes them.

> **What I could and couldn't check.** The driver's signatures were compared with AWS's own signer (the one the AWS SDK for JavaScript uses) over 136 requests, and every request in the driver's tests is checked by a fake S3 that recomputes the signature, the body's hash and `Content-MD5` on its own. It hasn't been run against a real bucket (AWS, MinIO, R2): the first time you point an app at one, try `Storage.put`, `get`, `files` and `delete` before relying on it, and tell me what it says.

## The limits, and what a `413` is

The starter's `config/http.ts` has what a form may be:

```ts
uploads: {
  maxBytes: env("UPLOAD_MAX_BYTES", 20 * 1_048_576),   // the whole request, files included: 20 MB
  memoryBytes: env("UPLOAD_MEMORY_BYTES", 1_048_576),  // a file up to 1 MB is held in memory; a bigger one goes to a temporary file
  maxFiles: env("UPLOAD_MAX_FILES", 20),
  tempPath: …/storage/framework/tmp,
},
```

A request over `maxBytes` is answered **`413 Payload Too Large`**, and one that isn't a well-formed form is a `400`. The temporary files are removed when the request has been answered, so keep a file with `store()` in the action that gets it.

- **Behind nginx:** nginx refuses a body over `client_max_body_size` (1 MB unless you say) before Coven sees it, with its own `413`. The Deployment option's `deploy/nginx.conf` sets it to 21 MB, one over `maxBytes`: change both together.
- **Keep `maxBytes` as small as your biggest upload.** The body is read before the `auth` middleware runs, so someone who isn't signed in can still send a file up to `maxBytes` before they're turned away.
- A request has **2 minutes** in all (`HTTP_REQUEST_TIMEOUT`): the slowest connection's upload must fit.

## From the front end

Send a `FormData`. Don't set `Content-Type` yourself: the browser writes `multipart/form-data` with the boundary its parts are split by, which only it knows.

```ts
const form = new FormData();
form.append("photo", fileInput.files[0]);

await fetch(`/api/students/${id}/photo`, { method: "POST", body: form, headers: { "X-XSRF-TOKEN": token }, credentials: "same-origin" });
```

(The Mana starter's `src/api/client.ts` does exactly this when you give it a `FormData`: `request("POST", "/students/1/photo", form)`, CSRF token and all.)

## Test an upload

`client.postMultipart()` sends a form, `UploadedFile.fakeImage()` and `UploadedFile.fake()` make files without any on disk, and `Storage.fake()` swaps the disk for one in memory that you can look at:

```ts
import { Storage, UploadedFile } from "@coven-js/coven";

test("a photo is kept, replacing the old one; a text file is refused", async () => {
  const disk = Storage.fake();
  const student = await StudentFactory.new().create();
  const photo = (name: string) => ({ photo: UploadedFile.fakeImage(name, 200, 200) });
  const url = `/api/students/${student.id}/photo`;

  (await client.postMultipart(url, photo("me.png"), { headers: { accept: "application/json" } })).assertOk().assertJsonPath("has_photo", true);

  const first = (await student.refresh()).photo_path as string;

  await disk.assertExists(first);
  (await client.postMultipart(url, photo("again.png"), { headers: { accept: "application/json" } })).assertOk();
  await disk.assertMissing(first);                                       // the old one is gone

  const refused = await client.postMultipart(url, { photo: UploadedFile.fake("notes.txt", "hello") }, { headers: { accept: "application/json" } });

  refused.assertUnprocessable().assertJsonValidationErrors(["photo"]);
});
```

## Making files: sending one to the client

```ts
import { Response } from "@coven-js/coven";

return Response.download(bytesOrText, "roster.csv");                    // a download: the type comes from the extension
return Response.download(bytes, "report.pdf", { inline: true });       // shown in the browser's own viewer
return await Response.file("/srv/school/handbook.pdf");                 // a file from disk (shown in the browser, unless `inline: false`)
```

`download` names the file in ASCII and in UTF-8 (so `Kwàbena.pdf` survives), and tells shared caches not to keep it. Both read the whole file into memory: right for a report, wrong for a 2 GB backup.

> **Mistake:** calling `response.json(...)` and then fetching the file with `fetch(...).json()` on the front end. A download is bytes: `await response.blob()`, then an `<a download>` link or `URL.createObjectURL(blob)`.

If your front end calls the API through `fetch`, a link such as `<a href="/api/reports/roster.csv">` works too, since the browser sends the session cookie with a link. A token client has to fetch with the header and save the blob.

## CSV

```ts
import { Csv, Response } from "@coven-js/coven";

const students = await Student.with("classroom").orderBy("last_name").get();

const csv = Csv.table({
  columns: [
    { header: "Name", value: (student) => student.full_name },    // worked out
    { header: "Grade", key: "grade" },                                      // a column of the row
    { header: "Class", value: (student) => student.classroom?.name ?? "" },
  ],
  rows: students,
}, { bom: true });                                                          // so Excel reads accents and Akan letters

return Response.download(csv, "roster.csv");
```

The result:

```
Name,Grade,Class
Ama Mensah,5,
```

- `{ bom: true }` is a small marker at the start of the file that makes **Excel read it as UTF-8**. Without it, `Ɛ`, `ɔ` and `é` often come out as rubbish.
- `{ delimiter: ";" }` for Excel in a locale that expects semicolons.
- **Safe by default:** a cell that starts with `=`, `+`, `-` or `@` gets a leading quote mark, since a student named `=HYPERLINK(…)` would otherwise run as a formula when someone opens the file (CSV injection).
- `Csv.parse(text)` reads one back.

## Excel

```ts
import { Response, Workbook } from "@coven-js/coven";

const book = new Workbook({ creator: "Greenfield School", title: "Roster" });

book.sheet("Roster")
  .columns([
    { header: "Name", key: "full_name" },                       // the first row: bold, frozen
    { header: "Grade", key: "grade" },
    { header: "Joined", key: "created_at", format: "date" },    // text, integer, number, money, percent, date, datetime, time
  ], { filter: true, headerStyle: { fill: "1F4E79", colour: "FFFFFF", bold: true } })
  .rows(students.map((student) => ({ full_name: student.full_name, grade: student.grade, created_at: student.created_at })));

return Response.download(book.toBuffer(), "roster.xlsx");
```

More that you'll want:

```ts
sheet.row(["Total", null, { formula: "SUM(C2:C99)", result: 4210 }], { bold: true });   // Excel works the formula out
sheet.merge("A1:D1");   sheet.freeze({ rows: 1 });   sheet.width(1, 30);
sheet.print({ orientation: "landscape", fitToWidth: true, paper: "A4" });
```

> **Mistake:** storing money as a float. Keep it as **whole pesewas** (an integer, in `unsignedInteger`) or a `decimal` column, divide by 100 for the cell and use the `money` format. A sum of floats drifts by a fraction of a pesewa, and the accounts won't balance.

## PDF

Two ways, which mix in one document: build it from pieces, or write HTML and CSS.

### From pieces: a report card

```ts
import { Pdf, Response } from "@coven-js/coven";

const student = await Student.with("scores").findOrFail(id);

const pdf = Pdf.document({ size: "A4", margin: 48, title: `Report card: ${student.full_name}`, author: "Greenfield School" })
  .header("Greenfield School")
  .footer("Page {page} of {pages}")
  .heading(`Report card: ${student.full_name}`)
  .paragraph([`Grade ${student.grade}`])
  .table({
    columns: [{ header: "Subject", key: "subject" }, { header: "Mark", key: "mark", width: 60 }],
    rows: student.scores.map((score) => ({ subject: score.subject, mark: score.mark })).all(),
    zebra: true,                                   // numbers are right-aligned; the heading repeats on every page
  });

return Response.download(pdf.toBuffer(), `report-${student.id}.pdf`);
```

(`.all()` turns the Collection that `map()` returns into a plain array, which `rows` takes.)

Pieces: `heading`, `text`, `paragraph` (with `{ text, bold, italic, link, colour }` runs), `list`, `table`, `rule`, `space`, `image(bytes or path)`, `box`, `pageBreak`, `header`, `footer`. Paper: `A3`, `A4`, `A5`, `letter`, `legal`, `orientation: "landscape"`.

### From HTML

```ts
const page = `<style>h1 { color: #1F4E79 } td { padding: 4px }</style>
  <h1>${student.full_name}</h1><p>Grade ${student.grade}</p>`;

return Response.download(Pdf.html(page, { author: "Greenfield School" }).toBuffer(), "report.pdf", { inline: true });
```

It reads a good deal of HTML and CSS: tables, lists, colours, borders, `@page`, fonts, even simple `flex` and `grid`. **It is not a browser.** No `position`, shadows, rounded corners, gradients, CSS variables, `calc()`, scripts or SVG; what it doesn't understand is skipped without an error. Draw one, look at it, adjust.

> **Mistake:** putting what a user typed straight into HTML (`${student.full_name}` above is fine for a name you control, not for a free text field). Pictures are **never fetched** from a URL or read from disk unless you allow it with `resolveImage`, so a template can't make the PDF read `/etc/passwd`: give images as `data:` addresses or bytes.

> **Mistake:** Akan and Ewe letters (`ɛ`, `ɔ`, `ŋ`) coming out as `?`. The built-in fonts (Helvetica, Times, Courier) cover Western European letters only. Register a TrueType font file, which is yours to license:
> ```ts
> pdf.registerFont("Noto Sans", { regular: "fonts/NotoSans-Regular.ttf", bold: "fonts/NotoSans-Bold.ttf" }, { fallback: true });
> ```

## Big files: don't make them in the request

Laying out thousands of rows takes seconds, and while it does, that Node process answers nobody else. The **Files** option of `coven new` adds `app/Exports/Exporter.ts`, which makes the file on a worker thread:

```ts
const file = await Exporter.make("xlsx", { title: "Members", subtitle: "Greenfield", filename: "members", columns: ["Name", "Email"], rows }, { author: "Ama", foot: "Printed by Ama" });
return Response.download(file, "members.xlsx");
```

It also stops one that takes longer than `exports.timeout` or too much memory, and answers `422` telling the user to ask for less. For one-off big files that isn't in your project, `Threads.run(new URL("./task.ts", import.meta.url), input)` runs a function on a thread (the input and answer are copied: plain data only, and the thread has **no app**: no `config()`, no database).

You can add the option to a project that exists: see the starter's `kits/files`, or run `npx @coven-js/installer upgrade --dry-run --keep --with=files` and copy what it makes.

## Attaching to an email

Mail takes bytes: `this.attachData(pdf.toBuffer(), "report.pdf")` ([Mail](09-mail.md#attach-a-file)), up to 10 MiB.

## Test the reports

```ts
const response = await client.get(`/api/students/${student.id}/report-card`);

response.assertOk();
assert.ok(response.body.startsWith("%PDF-"));                  // a PDF
assert.ok(response.body.startsWith("PK"));                     // an .xlsx (it's a zip)
```

**Next: [Events and notifications](12-events-and-notifications.md).**
