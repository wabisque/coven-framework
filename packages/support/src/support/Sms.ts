import { GSM_BASIC, GSM_EXTENDED } from "#internal/sms";

// What an SMS of some text costs (H54): how many messages the carrier will bill it as. Text of only GSM 03.38 characters is sent as 7-bit
// septets — 160 to a message, or 153 once it takes more than one, 7 of the 160 going to the header that puts the pieces back together — and
// `^ { } \ [ ~ ] | €` (and a form feed) take two septets each. A single character outside it (an ɛ or ɔ, as in a Ghanaian name, or a curly
// quote pasted from a word processor) sends the whole text as UCS-2, 70 characters to a message, or 67 in pieces, counted in UTF-16 code
// units; so one ɛ can turn one message into three. A character is never split between two pieces.
export default class Sms {
  // The text's encoding, how long it is in that encoding's units (septets, or UTF-16 code units), how many messages it is and how many
  // units one holds, as it's sent.
  static segments(text: string): SmsSegments {
    const unicode = [...text].some((character) => !GSM_BASIC.has(character) && !GSM_EXTENDED.has(character));
    const cost = (character: string) => unicode ? character.length : GSM_EXTENDED.has(character) ? 2 : 1;
    const units = [...text].reduce((total, character) => total + cost(character), 0);
    const single = unicode ? 70 : 160;
    const piece = unicode ? 67 : 153;

    if(units <= single)
      return { encoding: unicode ? "ucs2" : "gsm7", units, segments: units ? 1 : 0, perSegment: single, remaining: single - units };

    let segments = 1;
    let used = 0;

    for(const character of text) {
      const size = cost(character);

      if(used + size > piece) {
        segments++;
        used = 0;
      }

      used += size;
    }

    return { encoding: unicode ? "ucs2" : "gsm7", units, segments, perSegment: piece, remaining: piece - used };
  }

  // Whether the text can be sent in the GSM alphabet, at the cheaper rate.
  static isGsm(text: string): boolean {
    return [...text].every((character) => GSM_BASIC.has(character) || GSM_EXTENDED.has(character));
  }
}

export interface SmsSegments {
  // "gsm7", or "ucs2" when a character needs it.
  readonly encoding: "gsm7" | "ucs2";
  // The text's length in the encoding's units: septets (an extended character two) or UTF-16 code units.
  readonly units: number;
  // The messages it is sent as: 0 for no text.
  readonly segments: number;
  // The units a message holds: 160 or 70 for a single one, 153 or 67 of each when there are more.
  readonly perSegment: number;
  // The units left in the last message.
  readonly remaining: number;
}
