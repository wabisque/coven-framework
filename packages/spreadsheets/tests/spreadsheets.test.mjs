// Spreadsheets (H41): CSV written and read (quoting, delimiters, byte order mark, the formula guard, tables); the ZIP the files are packed in, read back
// by a reader written here; and an Excel workbook — its parts, shared strings, numbers, dates, formulas, styles and formats, columns, headings, merged
// cells, printing, what's refused — each part checked as XML (xmllint, when it's there).
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";

import { check } from "@coven-js/suite/check";

const { Csv, Workbook } = await import("@coven-js/spreadsheets");

const throws = run => {
  try {
    run();

    return null;
  } catch(error) {
    return error.message;
  }
};

// A ZIP read: each file's name and what it holds, checked against the central directory and its checksum.
function unzip(buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  const files = new Map();
  const problems = [];

  for(let index = 0; index < count; index++) {
    if(buffer.readUInt32LE(at) != 0x02014b50)
      problems.push("central header");

    const method = buffer.readUInt16LE(at + 10);
    const sum = buffer.readUInt32LE(at + 16);
    const packed = buffer.readUInt32LE(at + 20);
    const size = buffer.readUInt32LE(at + 24);
    const nameLength = buffer.readUInt16LE(at + 28);
    const offset = buffer.readUInt32LE(at + 42);
    const name = buffer.subarray(at + 46, at + 46 + nameLength).toString("utf8");
    const dataAt = offset + 30 + buffer.readUInt16LE(offset + 26) + buffer.readUInt16LE(offset + 28);
    const body = buffer.subarray(dataAt, dataAt + packed);
    const data = method == 8 ? inflateRawSync(body) : body;

    if(buffer.readUInt32LE(offset) != 0x04034b50) problems.push(`${name}: local header`);
    if(data.length != size) problems.push(`${name}: size`);
    if(crc32(data) != sum) problems.push(`${name}: checksum`);

    files.set(name, data.toString("utf8"));
    at += 46 + nameLength;
  }

  return { files, problems, order: [...files.keys()] };
}

// ---------- CSV ----------
check("CSV: rows as lines of fields, ended with CRLF", Csv.stringify([["a", "b"], ["1", "2"]]) == "a,b\r\n1,2\r\n");
check("CSV: a field with the delimiter, a quote, a line break or edge spaces is quoted, a quote doubled", Csv.stringify([['a,b', 'say "hi"', "two\nlines", " padded", "plain"]]) == '"a,b","say ""hi""","two\nlines"," padded",plain\r\n');
check("CSV: none is empty; booleans, numbers, bigints and dates as text; a number that isn't one is empty", Csv.stringify([[null, undefined, true, false, 12.5, -3, 10n ** 20n, new Date("2026-11-29T08:30:00Z"), NaN, Infinity]]) == ',,true,false,12.5,-3,100000000000000000000,2026-11-29T08:30:00.000Z,,\r\n');
check("CSV: text a spreadsheet would run as a formula gets a leading quote mark; numbers as text don't", Csv.stringify([["=1+1", "+233 24 555", "-5", "@SUM(A1)", "\tTab", "-12.5", "fine"]]) == "'=1+1,'+233 24 555,-5,'@SUM(A1),'\tTab,-12.5,fine\r\n");
check("CSV: …unless guardFormulas is off", Csv.stringify([["=1+1"]], { guardFormulas: false }) == "=1+1\r\n");
check("CSV: delimiter, line ending, quote all, byte order mark", Csv.stringify([["a", "b;c"]], { delimiter: ";", eol: "\n", quote: "all", bom: true }) == '﻿"a";"b;c"\n'.replace('"b;c"', '"b;c"'));
check("CSV: a delimiter that isn't one character, or is a quote, is refused", throws(() => Csv.stringify([["a"]], { delimiter: "::" })).startsWith("A CSV's delimiter") && throws(() => Csv.stringify([["a"]], { delimiter: '"' })) !== null);
check("CSV: a table — its headings, then each row's values by key or value()", Csv.table({ columns: [{ header: "Number", key: "number" }, { header: "Total", value: row => row.total / 100 }], rows: [{ number: "INV-1", total: 125050 }, { number: "INV-2", total: 99 }] }) == "Number,Total\r\nINV-1,1250.5\r\nINV-2,0.99\r\n");
check("CSV: …headings: false leaves the heading row out; rows may be any iterable", Csv.table({ columns: [{ header: "N", key: "n" }], rows: new Set([{ n: 1 }, { n: 2 }]), headings: false }) == "1\r\n2\r\n");
check("CSV: parse reads quoted fields, doubled quotes, embedded line breaks and every line ending", JSON.stringify(Csv.parse('a,"b,c","say ""hi"""\r\n"two\nlines",,x\n1,2,3\r4,5,6')) == JSON.stringify([["a", "b,c", 'say "hi"'], ["two\nlines", "", "x"], ["1", "2", "3"], ["4", "5", "6"]]));
check("CSV: …drops a byte order mark, takes a last line with no ending, and a different delimiter", JSON.stringify(Csv.parse("﻿a;b\nc;d", { delimiter: ";" })) == '[["a","b"],["c","d"]]' && JSON.stringify(Csv.parse("a\n")) == '[["a"]]' && JSON.stringify(Csv.parse("")) == "[]");
check("CSV: …an unclosed quote is an error", throws(() => Csv.parse('a,"b')).startsWith("The CSV ends inside a quoted field"));
const tricky = [["name", 'He said, "go"', "line1\nline2"], ["", " ", "ɛɔŋ Ghana"], ["a", "", ""]];
check("CSV: what's written is read back as it was", JSON.stringify(Csv.parse(Csv.stringify(tricky, { guardFormulas: false }))) == JSON.stringify(tricky));

// ---------- The workbook ----------
const book = new Workbook({ creator: "Ledger", title: "Invoices", company: "Mensah & Sons", created: new Date("2026-11-29T08:00:00Z") });
const sheet = book.sheet("Invoices", { tabColour: "#1F4E79", gridlines: false });
sheet.columns([
  { header: "Number", key: "number", width: 14 },
  { header: "Customer", key: "customer" },
  { header: "Issued", key: "issued", format: "date" },
  { header: "Total", key: "total", format: "money" },
  { header: "Paid", key: "paid" },
], { filter: true });
sheet.row({ number: "INV-0001", customer: "Accra Wholesale", issued: new Date("2026-11-02T00:00:00Z"), total: 12505.5, paid: true });
sheet.row(["INV-0002", "Tema <Supplies> & Co", new Date("2026-11-03T14:30:00Z"), 99, false]);
sheet.row(["Total", null, null, { formula: "SUM(D2:D3)", result: 12604.5 }, null], { bold: true });
sheet.set("G1", "Note", { fill: "FFF2CC", border: "thin", align: "centre", wrap: true, colour: "9C0006", italic: true, underline: true, size: 12 });
sheet.set("G2", { value: "  padded\nline", style: { format: "0.0%" } });
sheet.merge("G4:H4").height(1, 24).print({ orientation: "landscape", fitToWidth: true, paper: "A4" });
sheet.set("G4", 1);
const bytes = book.toBuffer();
const zip = unzip(bytes);
const sheetXml = zip.files.get("xl/worksheets/sheet1.xml") ?? "";
const stylesXml = zip.files.get("xl/styles.xml") ?? "";
const strings = zip.files.get("xl/sharedStrings.xml") ?? "";

check("the file is a ZIP: its central directory, local headers, sizes and checksums agree, [Content_Types].xml first", bytes.subarray(0, 2).toString() == "PK" && !zip.problems.length && zip.order[0] == "[Content_Types].xml", zip.problems.join());
check("…with the parts Excel wants: workbook, its relationships, a sheet, styles, shared strings, document properties", ["_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/worksheets/sheet1.xml", "xl/styles.xml", "xl/sharedStrings.xml", "docProps/core.xml", "docProps/app.xml"].every(name => zip.files.has(name)), zip.order.join());

let xmlProblems = "";

try {
  const dir = await mkdtemp(join(tmpdir(), "xlsx-"));

  for(const [name, text] of zip.files) {
    const path = join(dir, name.replace(/[/[\]]/g, "_"));

    await writeFile(path, text);

    try {
      execFileSync("xmllint", ["--noout", path], { stdio: "pipe" });
    } catch(error) {
      xmlProblems += error.code == "ENOENT" ? "" : `${name}: ${error.stderr}`;
    }
  }

  await rm(dir, { recursive: true });
} catch(error) {
  xmlProblems += error.message;
}

check("…each part is well-formed XML", xmlProblems == "", xmlProblems);
check("the workbook names its sheet, and the properties are kept", zip.files.get("xl/workbook.xml").includes('<sheet name="Invoices" sheetId="1" r:id="rId1"/>') && zip.files.get("docProps/core.xml").includes("<dc:creator>Ledger</dc:creator>") && zip.files.get("docProps/core.xml").includes("<dc:title>Invoices</dc:title>") && zip.files.get("docProps/core.xml").includes("2026-11-29T08:00:00Z") && zip.files.get("docProps/app.xml").includes("<Company>Mensah &amp; Sons</Company>"));
check("strings are shared: each once, escaped, with edge spaces and line breaks preserved", (strings.match(/<si>/g) ?? []).length == 11 && strings.includes("<t>Tema &lt;Supplies&gt; &amp; Co</t>") && strings.includes('<t xml:space="preserve">  padded\nline</t>'), strings);
check("numbers, booleans and a formula with its result", sheetXml.includes('<c r="D2" s="') && sheetXml.includes("<v>12505.5</v>") && sheetXml.includes('t="b"><v>1</v>') && sheetXml.includes('t="b"><v>0</v>') && sheetXml.includes("<f>SUM(D2:D3)</f><v>12604.5</v>"), sheetXml.slice(0, 900));
check("dates are Excel's serial numbers — 2 Nov 2026 is 46328, with its time of day a fraction — in the column's format", sheetXml.includes("<v>46328</v>") && sheetXml.includes("<v>46329.604166666664</v>") && stylesXml.includes('<numFmt numFmtId="164" formatCode="yyyy-mm-dd"/>'), stylesXml.slice(0, 300));
const dated = new Workbook();

dated.sheet("D").set("A1", new Date("2026-11-02T00:00:00Z")).set("A2", new Date("2026-11-02T09:15:00Z")).set("A3", new Date("2026-11-02T00:00:00Z"), { format: "dd/mm/yyyy" });
const datedFiles = unzip(dated.toBuffer()).files;
check("a date with no format of its own gets a date's, or a date-time's if it has a time of day; its own wins", datedFiles.get("xl/styles.xml").includes('formatCode="yyyy-mm-dd"') && datedFiles.get("xl/styles.xml").includes('formatCode="yyyy-mm-dd hh:mm"') && datedFiles.get("xl/styles.xml").includes('formatCode="dd/mm/yyyy"'), datedFiles.get("xl/styles.xml").slice(0, 330));
check("the heading row is bold, and the cells of a column take its format: `money` is Excel's own #,##0.00", stylesXml.includes("<b/>") && stylesXml.includes('numFmtId="4"'));
check("a style: fill, border, alignment, font — and a custom format declared once", stylesXml.includes('<fgColor rgb="FFFFF2CC"/>') && stylesXml.includes('<left style="thin">') && stylesXml.includes('horizontal="center"') && stylesXml.includes('wrapText="1"') && stylesXml.includes('<color rgb="FF9C0006"/>') && stylesXml.includes('<sz val="12"/>') && stylesXml.includes("<i/>") && stylesXml.includes("<u/>") && stylesXml.includes('<numFmt numFmtId="165" formatCode="0.0%"/>'), stylesXml);
check("a column's width, the auto one fitted to what's in it; a row's height", sheetXml.includes('<col min="1" max="1" width="14.71" customWidth="1"/>') && /<col min="2" max="2" width="2\d\.71"/.test(sheetXml) && sheetXml.includes('<row r="1" ht="24" customHeight="1">'), sheetXml.slice(0, 600));
check("the heading is frozen, and filtered", sheetXml.includes('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>') && sheetXml.includes('<autoFilter ref="A1:E1"/>'));
check("a merged range, the tab's colour, no gridlines, and how it prints", sheetXml.includes('<mergeCell ref="G4:H4"/>') && sheetXml.includes('<tabColor rgb="FF1F4E79"/>') && sheetXml.includes('showGridLines="0"') && sheetXml.includes('<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>') && sheetXml.includes('<pageSetUpPr fitToPage="1"/>'));
check("the sheet knows its extent, and its parts come in the order Excel wants", sheetXml.includes('<dimension ref="A1:G4"/>') && sheetXml.indexOf("<sheetViews>") < sheetXml.indexOf("<cols>") && sheetXml.indexOf("<cols>") < sheetXml.indexOf("<sheetData>") && sheetXml.indexOf("<sheetData>") < sheetXml.indexOf("<autoFilter") && sheetXml.indexOf("<autoFilter") < sheetXml.indexOf("<mergeCells") && sheetXml.indexOf("<mergeCells") < sheetXml.indexOf("<pageMargins") && sheetXml.indexOf("<pageMargins") < sheetXml.indexOf("<pageSetup"));

// Two sheets; the same style, the same number.
const two = new Workbook();

two.sheet("Alpha").set("A1", "x", { bold: true }).set("A2", "y", { bold: true }).set("A3", "z", { bold: true, italic: true });
two.sheet("Beta").row([1, 2]);
const twoZip = unzip(two.toBuffer());
const alpha = twoZip.files.get("xl/worksheets/sheet1.xml");
check("a second sheet is its own part; a style asked for twice is one", twoZip.files.has("xl/worksheets/sheet2.xml") && twoZip.files.get("xl/workbook.xml").includes('name="Beta" sheetId="2" r:id="rId2"') && /r="A1" s="1"/.test(alpha) && /r="A2" s="1"/.test(alpha) && /r="A3" s="2"/.test(alpha), alpha);
check("a workbook with no sheet has one, Sheet1", unzip(new Workbook().toBuffer()).files.has("xl/worksheets/sheet1.xml"));

// Tables.
const rows = [{ id: 1, name: "Ama", total: 10.5 }, { id: 2, name: "Kofi", total: 20 }];
const table = Workbook.table(rows, [{ header: "ID", key: "id" }, { header: "Who", key: "name", width: 20 }, { header: "Total", value: row => ({ value: row.total * 2, style: { bold: true } }), format: "money" }], { sheet: "People" });
const tableXml = unzip(table.toBuffer()).files.get("xl/worksheets/sheet1.xml");
check("Workbook.table(): the headings and a row for each, values by key or by value(row), styled cells kept", unzip(table.toBuffer()).files.get("xl/workbook.xml").includes('name="People"') && tableXml.includes("<v>21</v>") && tableXml.includes("<v>40</v>") && tableXml.includes('<dimension ref="A1:C3"/>'), tableXml);

// What's refused.
check("a number Excel can't hold, and a cell too long, name the cell", throws(() => { const s = new Workbook().sheet("S"); s.set("B3", NaN); new Workbook().sheet("S"); const w = new Workbook(); w.sheet("S").set("B3", NaN); w.toBuffer(); }) == "S!B3 is NaN, which isn't a number Excel can hold." && throws(() => { const w = new Workbook(); w.sheet("S").set("A1", "x".repeat(32768)); w.toBuffer(); }).startsWith("S!A1 holds 32,768 characters"));
check("a date before 1900 is refused", throws(() => { const w = new Workbook(); w.sheet("S").set("A1", new Date("1850-01-01")); w.toBuffer(); }).includes("a date Excel can't hold"));
check("a sheet's name: not blank, not over 31 characters, none of : \\ / ? * [ ], not taken (whatever the case)", ["", "x".repeat(32), "a:b", "a/b", "a?", "[a]", "'a"].every(name => throws(() => new Workbook().sheet(name)) !== null) && throws(() => { const w = new Workbook(); w.sheet("Sales"); w.sheet("sales"); }) == 'The workbook has a sheet named "sales" already.');
check("an address and a range that aren't, a colour that isn't, a key no column has", throws(() => new Workbook().sheet("S").set("1A", 1)).includes("isn't a cell's address") && throws(() => new Workbook().sheet("S").merge("A1")).includes("isn't a range") && throws(() => { const w = new Workbook(); w.sheet("S").set("A1", "x", { fill: "red" }); w.toBuffer(); }).includes("isn't a colour") && throws(() => new Workbook().sheet("S").columns([{ header: "A", key: "a" }]).row({ b: 1 })).includes('which no column of "S" has as its key: a'));
check("control characters XML can't hold are left out", unzip((() => { const w = new Workbook(); w.sheet("S").set("A1", "a\u0000b\u0007c\uD800d"); return w.toBuffer(); })()).files.get("xl/sharedStrings.xml").includes("<t>abcd</t>"));

// Saved and big.
const dir = await mkdtemp(join(tmpdir(), "xlsx-"));
await table.save(join(dir, "people.xlsx"));
check("save() writes the file", (await readFile(join(dir, "people.xlsx"))).equals(table.toBuffer()) || (await readFile(join(dir, "people.xlsx"))).subarray(0, 2).toString() == "PK");
await rm(dir, { recursive: true });

const started = Date.now();
const big = new Workbook();
const bigSheet = big.sheet("Big").columns([{ header: "A", key: "a" }, { header: "B", key: "b", format: "money" }, { header: "C", key: "c" }]);

for(let index = 0; index < 50_000; index++)
  bigSheet.row([`row ${index}`, index * 1.5, index % 2 == 0]);

const bigZip = unzip(big.toBuffer());
check("50,000 rows in under 5 seconds, and read back whole", Date.now() - started < 5000 && (bigZip.files.get("xl/worksheets/sheet1.xml").match(/<row /g) ?? []).length == 50_001 && !bigZip.problems.length, `${Date.now() - started} ms`);
