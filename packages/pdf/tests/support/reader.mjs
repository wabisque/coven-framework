// A reader of the PDFs Coven writes, for the suites: the file's structure checked (header, each object where the cross-reference table says, the trailer), its objects
// by number, each page's content decoded into text with where it's drawn, and the fonts' characters mapped back.
import { inflateSync } from "node:zlib";

export function read(buffer) {
  const text = buffer.toString("latin1");
  const problems = [];

  if(!text.startsWith("%PDF-1.7\n"))
    problems.push("header");

  if(!text.endsWith("%%EOF\n"))
    problems.push("end");

  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)?.[1]);

  if(text.slice(start, start + 4) != "xref")
    problems.push("startxref doesn't point to xref");

  const size = Number(/xref\n0 (\d+)\n/.exec(text.slice(start))?.[1]);
  const entries = [...text.slice(start).matchAll(/^(\d{10}) (\d{5}) ([nf]) $/gm)].map(match => ({ offset: Number(match[1]), kind: match[3] }));
  const objects = new Map();

  if(entries.length != size)
    problems.push(`xref has ${entries.length} entries, says ${size}`);

  entries.forEach(({ offset, kind }, id) => {
    if(kind != "n" || id == 0)
      return;

    if(!text.startsWith(`${id} 0 obj\n`, offset)) {
      problems.push(`object ${id} isn't at ${offset}`);

      return;
    }

    const end = text.indexOf("\nendobj\n", offset);
    const body = buffer.subarray(offset + `${id} 0 obj\n`.length, end);
    const streamAt = body.indexOf("\nstream\n");
    const dictionary = body.subarray(0, streamAt < 0 ? body.length : streamAt).toString("latin1");
    let data = null;

    if(streamAt >= 0) {
      const length = Number(/\/Length (\d+)/.exec(dictionary)?.[1]);
      const raw = body.subarray(streamAt + 8, streamAt + 8 + length);

      if(body.subarray(streamAt + 8 + length).toString("latin1") != "\nendstream")
        problems.push(`object ${id}: stream length`);

      data = /\/Filter \/FlateDecode/.test(dictionary) ? inflateSync(raw) : raw;
    }

    objects.set(id, { dictionary, data });
  });

  const trailer = /trailer\n(<<.*>>)\nstartxref/s.exec(text)?.[1] ?? "";
  const root = Number(/\/Root (\d+) 0 R/.exec(trailer)?.[1]);
  const info = Number(/\/Info (\d+) 0 R/.exec(trailer)?.[1]);
  const kids = [...(/\/Kids \[([^\]]*)\]/.exec(objects.get(Number(/\/Pages (\d+) 0 R/.exec(objects.get(root)?.dictionary ?? "")?.[1]))?.dictionary ?? "")?.[1] ?? "").matchAll(/(\d+) 0 R/g)].map(match => Number(match[1]));
  const ref = (dictionary, key) => Number(new RegExp(`/${key} (\\d+) 0 R`).exec(dictionary)?.[1]);

  const pages = kids.map(id => {
    const { dictionary } = objects.get(id);
    const fonts = {};

    for(const match of (/\/Font << ([^>]*) >>/.exec(dictionary)?.[1] ?? "").matchAll(/\/(\S+) (\d+) 0 R/g))
      fonts[match[1]] = fontOf(objects, Number(match[2]));

    const content = objects.get(ref(dictionary, "Contents"))?.data?.toString("latin1") ?? "";
    const mediaBox = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(dictionary)?.slice(1).map(Number) ?? [];
    const shown = [];

    for(const match of content.matchAll(/BT \/(\S+) ([\d.]+) Tf ([\d. ]+) rg ([\d.-]+) ([\d.-]+) Td <([0-9A-F]*)> Tj ET/g)) {
      const font = fonts[match[1]];

      shown.push({ font: match[1], size: Number(match[2]), colour: match[3].trim(), x: Number(match[4]), y: Number(match[5]), text: font ? font.decode(match[6]) : "", coven: match[6] });
    }

    const links = [...dictionary.matchAll(/\/Annots \[([^\]]*)\]/g)].flatMap(match => [...match[1].matchAll(/(\d+) 0 R/g)].map(each => objects.get(Number(each[1])).dictionary));

    return { id, dictionary, fonts, content, mediaBox, shown, links, images: [...dictionary.matchAll(/\/Im(\d+) (\d+) 0 R/g)].map(match => ({ name: `Im${match[1]}`, id: Number(match[2]) })) };
  });

  return { text, problems, objects, root, info, pages, trailer, infoDictionary: objects.get(info)?.dictionary ?? "" };
}

// A font as the page names it: how its codes in a Tj read as characters.
function fontOf(objects, id) {
  const { dictionary } = objects.get(id);

  if(/\/Subtype \/Type0/.test(dictionary)) {
    const toUnicode = objects.get(Number(/\/ToUnicode (\d+) 0 R/.exec(dictionary)[1])).data.toString("latin1");
    const map = new Map([...toUnicode.matchAll(/<([0-9a-f]{4})> <([0-9a-f]+)>/g)].map(match => [match[1].toUpperCase(), String.fromCharCode(...match[2].match(/.{4}/g).map(unit => parseInt(unit, 16)))]));

    return { dictionary, type: "type0", decode: hex => (hex.match(/.{4}/g) ?? []).map(glyph => map.get(glyph) ?? "�").join("") };
  }

  const WIN = new Map(Object.entries({ 128: "€", 130: "‚", 131: "ƒ", 132: "„", 133: "…", 145: "‘", 146: "’", 147: "“", 148: "”", 149: "•", 150: "–", 151: "—", 153: "™" }));

  return { dictionary, type: "standard", decode: hex => (hex.match(/../g) ?? []).map(byte => { const code = parseInt(byte, 16); return WIN.get(String(code)) ?? String.fromCharCode(code); }).join("") };
}

// The lines of text on a page, top to bottom, left to right: each line's words joined, as a person reads it.
export function lines(page) {
  const rows = new Map();

  for(const item of page.shown) {
    const key = Math.round(item.y * 2) / 2;

    rows.set(key, [...rows.get(key) ?? [], item]);
  }

  return [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, items]) => items.sort((a, b) => a.x - b.x).map(item => item.text).join(" "));
}
