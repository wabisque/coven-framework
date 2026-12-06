import type { Declaration, FontFaceRule, HtmlElement, PageRule, Rule, Selector, Step } from "#internal/html";
import { lengthOf } from "#internal/html";

// CSS read, and selectors matched (H41): rules with their selectors — a tag, `*`, `.class`, `#id`, `[attribute]` and `[attribute=value]` (also ^=, $=, *=, ~=), the pseudo-classes
// `:first-child`, `:last-child`, `:only-child`, `:nth-child()` (a number, `odd`, `even`, `an+b`), `:not()` of a simple selector, and the combinators space, `>`, `+` and `~`; `@media`
// rules for print and all (screen's are left out); `@page` for the size and margins; and declarations with `!important`. Pseudo-elements and the pseudo-classes that need a mouse
// match nothing. What it can't read it skips, as CSS says to, and goes on.
export default class StyleSheet {
  readonly rules: Rule[] = [];
  readonly page: PageRule = {};
  // The `@font-face` rules (H58): a family, whether it's the bold or italic face, and the addresses its `src` gives, in order.
  readonly fontFaces: FontFaceRule[] = [];
  private order = 0;

  constructor(css: string, firstOrder = 0) {
    this.order = firstOrder;
    this.read(css.replace(/\/\*[\s\S]*?\*\//g, ""));
  }

  get next(): number {
    return this.order;
  }

  // Declarations `a: b; c: d !important`, as written in a style attribute or a rule.
  static declarations(text: string): Declaration[] {
    const found: Declaration[] = [];

    for(const part of StyleSheet.split(text, ";")) {
      const colon = part.indexOf(":");

      if(colon < 1)
        continue;

      const name = part.slice(0, colon).trim().toLowerCase();
      let value = part.slice(colon + 1).trim();
      const important = /!\s*important\s*$/i.test(value);

      if(important)
        value = value.replace(/!\s*important\s*$/i, "").trim();

      if(name && value)
        found.push({ name, value, important });
    }

    return found;
  }

  // Whether an element is what a selector says.
  static matches(element: HtmlElement, selector: Selector): boolean {
    const test = (at: number, current: HtmlElement): boolean => {
      const step = selector.steps[at]!;

      if(!StyleSheet.matchesStep(current, step))
        return false;

      if(at == 0)
        return true;

      switch(step.combinator) {
        case ">": return current.parent !== null && current.parent.tag != "#document" && test(at - 1, current.parent);
        case "+": {
          const all = StyleSheet.siblings(current);
          const previous = all[all.indexOf(current) - 1];

          return previous !== undefined && test(at - 1, previous);
        }
        case "~": return StyleSheet.siblings(current).some((each, index, all) => index < all.indexOf(current) && test(at - 1, each));
        default:
          for(let parent = current.parent; parent && parent.tag != "#document"; parent = parent.parent)
            if(test(at - 1, parent))
              return true;

          return false;
      }
    };

    return test(selector.steps.length - 1, element);
  }

  // `a, b, c` at the top level of the text, not inside quotes, brackets or parentheses.
  private static split(text: string, separator: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let quote = "";
    let current = "";

    for(const letter of text) {
      if(quote) {
        if(letter == quote)
          quote = "";
      } else if(letter == '"' || letter == "'")
        quote = letter;
      else if(letter == "(" || letter == "[")
        depth++;
      else if(letter == ")" || letter == "]")
        depth--;

      if(letter == separator && depth == 0 && !quote) {
        parts.push(current);
        current = "";
      } else
        current += letter;
    }

    if(current.trim())
      parts.push(current);

    return parts;
  }

  private static siblings(element: HtmlElement): HtmlElement[] {
    return (element.parent?.children ?? []).filter((child): child is HtmlElement => child.type == "element");
  }

  private static matchesStep(element: HtmlElement, step: Step): boolean {
    if(step.tag && step.tag != "*" && step.tag != element.tag)
      return false;

    if(step.id && element.attrs.id != step.id)
      return false;

    const classes = (element.attrs.class ?? "").split(/\s+/);

    if(step.classes.some(name => !classes.includes(name)))
      return false;

    for(const { name, operator, value } of step.attributes) {
      const actual = element.attrs[name];

      if(actual === undefined)
        return false;

      if((operator == "=" && actual != value) || (operator == "^=" && !actual.startsWith(value)) || (operator == "$=" && !actual.endsWith(value)) || (operator == "*=" && !actual.includes(value)) || (operator == "~=" && !actual.split(/\s+/).includes(value)))
        return false;
    }

    return step.pseudos.every(pseudo => StyleSheet.matchesPseudo(element, pseudo));
  }

  private static matchesPseudo(element: HtmlElement, pseudo: string): boolean {
    const siblings = StyleSheet.siblings(element);
    const index = siblings.indexOf(element);

    if(pseudo == "first-child")
      return index == 0;

    if(pseudo == "last-child")
      return index == siblings.length - 1;

    if(pseudo == "only-child")
      return siblings.length == 1;

    if(pseudo == "root")
      return element.tag == "html";

    const nth = /^nth-child\(\s*(.+?)\s*\)$/.exec(pseudo);

    if(nth) {
      const text = nth[1]!.toLowerCase().replace(/\s+/g, "");
      const position = index + 1;

      if(text == "odd")
        return position % 2 == 1;

      if(text == "even")
        return position % 2 == 0;

      const formula = /^([+-]?\d*)n([+-]\d+)?$/.exec(text);

      if(formula) {
        const a = formula[1] === "" || formula[1] === "+" ? 1 : formula[1] == "-" ? -1 : parseInt(formula[1]!, 10);
        const b = formula[2] ? parseInt(formula[2], 10) : 0;

        return a == 0 ? position == b : (position - b) / a >= 0 && Number.isInteger((position - b) / a);
      }

      return position == parseInt(text, 10);
    }

    const not = /^not\(\s*(.+?)\s*\)$/.exec(pseudo);

    if(not) {
      const parsed = StyleSheet.selector(not[1]!);

      return !(parsed && StyleSheet.matches(element, parsed));
    }

    return false;
  }

  // Selector text as steps, or null if it has something this doesn't read (a pseudo-element, an unknown token).
  private static selector(text: string): Selector | null {
    const steps: Step[] = [];
    let at = 0;
    let combinator: Step["combinator"] = null;
    const source = text.trim();
    let specificity = 0;

    while(at < source.length) {
      const spaced = /^\s*([>+~])\s*|^\s+/.exec(source.slice(at));

      if(spaced && steps.length) {
        combinator = (spaced[1] as ">" | "+" | "~" | undefined) ?? " ";
        at += spaced[0].length;
      }

      let tag: string | null = null;
      let id: string | null = null;
      const classes: string[] = [];
      const attributes: { name: string; operator: string; value: string }[] = [];
      const pseudos: string[] = [];
      const start = at;

      while(at < source.length && !/[\s>+~]/.test(source[at]!)) {
        const rest = source.slice(at);
        let found: RegExpExecArray | null;

        if((found = /^(\*|[a-zA-Z][\w-]*)/.exec(rest)) && at == start) {
          tag = found[1]!.toLowerCase();
          specificity += tag == "*" ? 0 : 1;
        } else if((found = /^#([\w-]+)/.exec(rest))) {
          id = found[1]!;
          specificity += 100;
        } else if((found = /^\.([\w-]+)/.exec(rest))) {
          classes.push(found[1]!);
          specificity += 10;
        } else if((found = /^\[\s*([\w-]+)\s*(?:([~^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]/.exec(rest))) {
          attributes.push({ name: found[1]!.toLowerCase(), operator: found[2] ?? "", value: found[3] ?? found[4] ?? found[5] ?? "" });
          specificity += 10;
        } else if((found = /^::/.exec(rest)))
          return null;
        else if((found = /^:([\w-]+(?:\((?:[^()]|\([^()]*\))*\))?)/.exec(rest))) {
          pseudos.push(found[1]!.toLowerCase());
          specificity += 10;
        } else
          return null;

        at += found[0].length;
      }

      if(at == start)
        return null;

      steps.push({ combinator: steps.length ? combinator : null, tag, id, classes, attributes, pseudos });
      combinator = null;
    }

    return steps.length ? { steps, specificity } : null;
  }

  private read(css: string): void {
    let at = 0;

    while(at < css.length) {
      const open = css.indexOf("{", at);
      const semicolon = css.indexOf(";", at);

      if(css.slice(at).trim().startsWith("@") && semicolon >= 0 && (open < 0 || semicolon < open)) {
        at = semicolon + 1;

        continue;
      }

      if(open < 0)
        break;

      const prelude = css.slice(at, open).trim();
      let depth = 1;
      let end = open + 1;

      while(end < css.length && depth > 0) {
        if(css[end] == "{")
          depth++;
        else if(css[end] == "}")
          depth--;

        end++;
      }

      const body = css.slice(open + 1, end - 1);

      at = end;

      if(prelude.startsWith("@media")) {
        if(/\b(print|all)\b/i.test(prelude) && !/\bnot\b/i.test(prelude) && !/\bscreen\b.*\bonly\b/i.test(prelude) && !/\(\s*(min|max)-/.test(prelude))
          this.read(body);
      } else if(/^@font-face\b/i.test(prelude)) {
        const declarations = StyleSheet.declarations(body);
        const get = (name: string) => declarations.find(declaration => declaration.name == name)?.value;
        const family = get("font-family")?.replace(/^["']|["']$/g, "").trim();
        const weight = get("font-weight")?.toLowerCase() ?? "normal";
        const sources = [...(get("src") ?? "").matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi)].map(match => (match[1] ?? match[2] ?? match[3] ?? "").trim()).filter(Boolean);

        if(family && sources.length)
          this.fontFaces.push({ family, bold: /^(bold|bolder)$/.test(weight) || /^\d+$/.test(weight) && parseInt(weight, 10) >= 600, italic: /italic|oblique/i.test(get("font-style") ?? ""), sources });
      } else if(prelude.startsWith("@page")) {
        for(const { name, value } of StyleSheet.declarations(body)) {
          if(name == "size")
            this.page.size = value;
          else if(name == "margin") {
            const parts = value.split(/\s+/).map(part => lengthOf(part, 12, 12));

            if(parts.length >= 1 && parts.every(part => part !== null)) {
              const [top = 0, right = top, bottom = top, left = right] = parts as number[];

              this.page.margin = [top, right, bottom, left];
            }
          }
        }
      } else if(!prelude.startsWith("@")) {
        const declarations = StyleSheet.declarations(body);

        for(const text of StyleSheet.split(prelude, ",")) {
          const selector = StyleSheet.selector(text);

          if(selector)
            this.rules.push({ selector, declarations, order: this.order++ });
        }
      }
    }
  }
}
