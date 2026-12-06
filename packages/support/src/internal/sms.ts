// GSM 03.38's default alphabet: one septet each. Without ESC (0x1B), which is the extension table's lead-in.
export const GSM_BASIC = new Set("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà");

// Its extension table: two septets each (ESC and the character).
export const GSM_EXTENDED = new Set("^{}\\[~]|€\f");
