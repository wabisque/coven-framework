import type { HtmlElement, HtmlNode } from "#internal/html";
import { BLOCK_TAGS, CLOSES, decodeEntities, RAW_TEXT_TAGS, VOID_TAGS } from "#internal/html";

// HTML read into a tree (H41), tolerantly, as a browser would for what a document needs: tags and attributes in any case, quoted or not; comments and the doctype left out;
// character references decoded; void tags (`<br>`, `<img>`) closed at once; the end tags HTML lets be left out (`<li>`, `<td>`, `<tr>`, `<p>`) implied; the content of `<style>`
// and `<script>` kept as text; and an end tag that closes nothing ignored. There's no such thing as bad HTML to it, only less or more of what was meant.
export default class HtmlParser {
  // The document: a root element holding what was read.
  static parse(html: string): HtmlElement {
    const root: HtmlElement = { type: "element", tag: "#document", attrs: {}, children: [], parent: null };
    const stack: HtmlElement[] = [root];
    const top = () => stack.at(-1)!;
    const add = (node: HtmlNode) => {
      node.parent = top();
      top().children.push(node);
    };
    // Closes the open elements an opening tag implies the end of: the outermost of those in `tags`, and what's inside it — looking no further than the list or table it's in.
    const closeWhile = (tags: readonly string[]) => {
      let lowest = -1;

      for(let at = stack.length - 1; at > 0; at--) {
        const tag = stack[at]!.tag;

        if(tags.includes(tag))
          lowest = at;
        else if(["ul", "ol", "table", "dl", "body", "div", "section", "article"].includes(tag))
          break;
      }

      if(lowest > 0)
        stack.length = lowest;
    };
    const pattern = /<!--[\s\S]*?-->|<![^>]*>|<\?[\s\S]*?\?>|<\/([a-zA-Z][^\s>/]*)\s*>|<([a-zA-Z][^\s>/]*)((?:\s+[^\s=/>"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?|\s*\/(?!>))*)\s*(\/?)>|([^<]+|<)/g;
    let match: RegExpExecArray | null;

    while((match = pattern.exec(html)) !== null) {
      if(match[5] !== undefined) {
        add({ type: "text", text: decodeEntities(match[5]), parent: null });

        continue;
      }

      if(match[1] !== undefined) {
        const tag = match[1].toLowerCase();
        const at = stack.map(each => each.tag).lastIndexOf(tag);

        if(at > 0)
          stack.length = at;

        continue;
      }

      if(match[2] === undefined)
        continue;

      const tag = match[2].toLowerCase();
      const attrs: Record<string, string> = {};

      for(const attribute of (match[3] ?? "").matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
        attrs[attribute[1]!.toLowerCase()] ??= decodeEntities(attribute[2] ?? attribute[3] ?? attribute[4] ?? "");

      if(CLOSES[tag])
        closeWhile(CLOSES[tag]);

      if(BLOCK_TAGS.has(tag)) {
        // A block ends an open paragraph, through any inline elements in it.
        for(let at = stack.length - 1; at > 0; at--) {
          const open = stack[at]!.tag;

          if(open == "p") {
            stack.length = at;

            break;
          }

          if(BLOCK_TAGS.has(open) || ["td", "th", "li", "body", "table"].includes(open))
            break;
        }
      }

      const element: HtmlElement = { type: "element", tag, attrs, children: [], parent: null };

      add(element);

      if(VOID_TAGS.has(tag) || match[4] == "/")
        continue;

      if(RAW_TEXT_TAGS.has(tag)) {
        const close = new RegExp(`</${tag}\\s*>`, "i");
        const rest = html.slice(pattern.lastIndex);
        const found = close.exec(rest);
        const content = found ? rest.slice(0, found.index) : rest;

        if(content)
          element.children.push({ type: "text", text: tag == "title" || tag == "textarea" ? decodeEntities(content) : content, parent: element });

        pattern.lastIndex += found ? found.index + found[0].length : rest.length;

        continue;
      }

      stack.push(element);
    }

    return root;
  }
}
