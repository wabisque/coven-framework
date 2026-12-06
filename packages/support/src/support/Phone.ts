// Phone numbers (H54): a number as people write it, made the one way SMS and mobile money take it, E.164 (`+233241234567`). The country the
// numbers are mostly of is the app's to say each time (`{ countryCode: "233" }`, from its configuration), so it isn't Ghana's unless the
// app is.
export default class Phone {
  // The number as E.164, or null when it can't be one. Spaces, dots, dashes and brackets are ignored. A number of the country is accepted
  // with its trunk prefix (`024 123 4567`), without it (`24 123 4567`), with the country code (`233 24 …`, `00233…`) or with a `+`; a `+`
  // number of another country is kept as it is when it has the digits of one (8 to 15 of them, the first not 0). `nationalLength` is the
  // digits after the country code, when the country has just one (9 in Ghana); without it, 4 to 14 digits are taken.
  static e164(input: string, options: PhoneOptions): string | null {
    const { countryCode, trunkPrefix = "0", nationalLength } = options;

    if(!/^\d{1,3}$/.test(countryCode))
      throw new TypeError(`The country code must be digits, as "233"; it was given "${countryCode}".`);

    const text = input.trim();

    if(!/^\+?[\d\s().-]+$/.test(text))
      return null;

    let digits = text.replace(/\D/g, "");

    if(text.startsWith("+") || digits.startsWith("00")) {
      digits = text.startsWith("+") ? digits : digits.slice(2);

      if(!digits.startsWith(countryCode))
        return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;

      digits = digits.slice(countryCode.length);
    } else if(trunkPrefix && digits.startsWith(trunkPrefix))
      digits = digits.slice(trunkPrefix.length);
    else if(digits.startsWith(countryCode) && nationalLength !== undefined && digits.length == countryCode.length + nationalLength)
      digits = digits.slice(countryCode.length);

    if(trunkPrefix && digits.startsWith(trunkPrefix))
      digits = digits.slice(trunkPrefix.length);

    const fits = nationalLength === undefined ? digits.length >= 4 && digits.length <= 14 : digits.length == nationalLength;

    return fits && /^[1-9]\d*$/.test(digits) ? `+${countryCode}${digits}` : null;
  }
}

export interface PhoneOptions {
  // The country's calling code, digits only: "233".
  readonly countryCode: string;
  // What its numbers start with when written nationally: "0" unless said; "" for a country with none.
  readonly trunkPrefix?: string;
  // The digits after the country code, if the country has one length for all of them: 9 in Ghana.
  readonly nationalLength?: number;
}
