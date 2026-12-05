// Numbers for people (H54): an ordinal (1st, 2nd, 3rd — 11th, 12th, 13th), and money. An amount of money is written from the digits of
// the number it's given, never by dividing a float: `currencyFromMinor(4150)` is made from the text "41.50", so no amount drifts by a
// pesewa, and a DECIMAL column's text (`"41.50"`, which MySQL gives) is formatted as it is.
export default class Num {
  // A whole number as an ordinal in English: 1 → "1st", 22 → "22nd", 103 → "103rd", 111 → "111th". Position 0 and negatives have one too.
  static ordinal(value: number): string {
    if(!Number.isInteger(value))
      throw new RangeError(`An ordinal is of a whole number; it was given ${value}.`);

    const last = Math.abs(value) % 100;
    const suffix = last >= 11 && last <= 13 ? "th" : (["th", "st", "nd", "rd"][last % 10] ?? "th");

    return `${value}${suffix}`;
  }

  // An amount as currency, `GHS` and the `en-GH` locale unless said ("GH₵1,234.50"). Text is formatted exactly as written.
  static currency(amount: number | string, options: CurrencyOptions = {}): string {
    const { currency = "GHS", locale = "en-GH", places } = options;
    const given = typeof amount == "string" ? amount.trim() : amount;

    if(typeof given == "string" && !isNumeric(given))
      throw new TypeError(`"${amount}" isn't an amount: write digits with an optional decimal point.`);

    if(typeof given == "number" && !Number.isFinite(given))
      throw new RangeError(`${given} isn't an amount.`);

    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      ...places === undefined ? {} : { minimumFractionDigits: places, maximumFractionDigits: places },
    }).format(given);
  }

  // An amount of the currency's smallest unit — pesewas — as currency: 123450 → "GH₵1,234.50". `places` are the digits of the unit (2).
  static currencyFromMinor(minor: number | bigint, options: CurrencyOptions = {}): string {
    const places = options.places ?? 2;

    if(typeof minor == "number" && !Number.isSafeInteger(minor))
      throw new RangeError(`An amount in pesewas is a whole number; it was given ${minor}.`);

    return Num.currency(Num.decimalOf(minor, places), { ...options, places });
  }

  // A whole number of minor units as a decimal text: 4150 → "41.50", -5 → "-0.05".
  static decimalOf(minor: number | bigint, places = 2): string {
    const value = BigInt(minor);
    const digits = (value < 0n ? -value : value).toString().padStart(places + 1, "0");
    const text = places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;

    return value < 0n ? `-${text}` : text;
  }
}

// Text of digits with an optional point, which Intl formats exactly as written.
function isNumeric(value: string): value is Intl.StringNumericLiteral {
  return /^-?\d+(\.\d+)?$/.test(value);
}

export interface CurrencyOptions {
  // The ISO 4217 code: GHS unless said.
  readonly currency?: string;
  // A BCP 47 locale: en-GH unless said.
  readonly locale?: string;
  // The digits after the point: the currency's own unless said (2 for currencyFromMinor).
  readonly places?: number;
}
