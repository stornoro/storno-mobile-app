import { normalizeIban } from './sepaEpcQr';

/** IBAN lengths per country, so a word glued to the IBAN by OCR is cut at the right place. */
const IBAN_LENGTHS: Record<string, number> = {
  RO: 24, MD: 24, DE: 22, AT: 20, BE: 16, BG: 22, CH: 21, CZ: 24, DK: 18, ES: 24, FI: 18, FR: 27, GB: 22, GR: 27, HR: 21,
  HU: 28, IE: 22, IT: 27, LT: 20, LU: 20, LV: 21, NL: 18, NO: 15, PL: 28, PT: 25, SE: 24, SI: 19, SK: 24, TR: 26, UA: 29,
};

/** ISO 13616 mod-97 check of a normalised IBAN. */
export function ibanChecksumOk(iban: string): boolean {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const v = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder === 1;
}

/** Romanian bank codes (characters 5–8 of a RO IBAN) → bank name, as it should read on the account. */
export const RO_BANK_CODES: Record<string, string> = {
  BTRL: 'Banca Transilvania',
  BRDE: 'BRD - Groupe Société Générale',
  RNCB: 'Banca Comercială Română',
  INGB: 'ING Bank',
  RZBR: 'Raiffeisen Bank',
  BACX: 'UniCredit Bank',
  CECE: 'CEC Bank',
  PIRB: 'First Bank',
  UGBI: 'Garanti BBVA',
  BREL: 'Libra Internet Bank',
  OTPV: 'OTP Bank',
  BUCU: 'Alpha Bank',
  CARP: 'Patria Bank',
  EXIM: 'Exim Banca Românească',
  BSEA: 'Intesa Sanpaolo Bank',
  BITR: 'Vista Bank',
  CITI: 'Citibank',
  BPOS: 'Banca Românească',
  REVO: 'Revolut Bank',
  TREZ: 'Trezoreria Statului',
  PORL: 'BRCI (ProCredit)',
  MIRO: 'Banca Millennium',
  ABNA: 'ABN AMRO',
  BRMA: 'Banca Românească',
  ROIN: 'Idea Bank',
  CRDZ: 'Crédit Agricole',
  FNNB: 'Credit Europe Bank',
  BLOM: 'Blom Bank',
  TBIB: 'TBI Bank',
  DAFB: 'Bank Leumi',
  BFER: 'Banca Feroviară',
};

/** The bank behind an IBAN, when Storno knows its code (Romanian IBANs only). */
export function bankNameFromIban(iban: string | null | undefined): string | null {
  const v = normalizeIban(iban);
  if (!v.startsWith('RO') || v.length < 8) return null;
  return RO_BANK_CODES[v.slice(4, 8)] ?? null;
}

/**
 * IBANs found in free text (an OCR result, a pasted statement, an EPC QR line): tolerant to
 * spaces and hyphens between groups, OCR's usual confusions (O↔0, I/l↔1 inside the digits) and
 * lower case; only checksum-valid candidates are returned, best (longest) first, without duplicates.
 */
export function extractIbans(text: string | null | undefined): string[] {
  if (!text) return [];
  const found = new Set<string>();
  // a country code + 2 check digits, then 11–30 alphanumerics possibly split by spaces/hyphens
  const re = /\b([A-Za-z]{2})\s?([0-9OIl]{2})((?:[\s-]?[A-Za-z0-9]){11,34})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const country = m[1]!.toUpperCase();
    const check = m[2]!.replace(/O/g, '0').replace(/[Il]/g, '1');
    const body = m[3]!.replace(/[\s-]/g, '').toUpperCase();
    const raw = country + check + body;
    // try the raw read, then the OCR-corrected digit part (RO: 4 letters of bank code, then 16 digits/alnum)
    const candidates = [raw];
    if (country === 'RO' && raw.length >= 24) {
      const bank = raw.slice(4, 8);
      const rest = raw.slice(8, 24).replace(/O/g, '0').replace(/[Il]/g, '1');
      candidates.push(country + check + bank + rest);
    }
    for (const c of candidates) {
      // the country's length when known, else the longest checksum-valid prefix (OCR may glue the next word)
      const known = IBAN_LENGTHS[country];
      const lengths = known ? [known] : Array.from({ length: 20 }, (_, i) => 34 - i);
      let hit: string | null = null;
      for (const len of lengths) {
        const cut = c.slice(0, len);
        if (cut.length === len && ibanChecksumOk(cut)) { hit = cut; break; }
      }
      if (hit) { found.add(hit); break; }
    }
  }
  return Array.from(found).sort((a, b) => b.length - a.length);
}

export interface EpcQrDetails { iban: string; bic?: string; name?: string }

/** A SEPA/EPC payment QR ("BCD\n002\n1\nSCT\nBIC\nName\nIBAN\n…") → the account it pays into. */
export function parseEpcQr(data: string | null | undefined): EpcQrDetails | null {
  if (!data || !data.startsWith('BCD')) return null;
  const lines = data.split(/\r?\n/);
  if (lines.length < 7 || lines[3] !== 'SCT') return null;
  const iban = normalizeIban(lines[6]);
  if (!ibanChecksumOk(iban)) return null;
  return { iban, bic: lines[4]?.trim() || undefined, name: lines[5]?.trim() || undefined };
}
