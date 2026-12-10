import { extractIbans, bankNameFromIban, parseEpcQr, ibanChecksumOk } from '../iban';

// checksum-valid sample IBANs (not real accounts)
const BT = 'RO49AAAA1B31007593840000'; // the ISO example IBAN for RO (checksum-valid, not an account)

describe('iban utils', () => {
  it('finds a spaced IBAN in OCR text and fixes O/0 confusions', () => {
    expect(extractIbans('Cont: RO49 AAAA 1B31 0075 9384 0000 Titular')).toEqual([BT]);
    expect(extractIbans('ro49aaaa1b310075938400OO')).toEqual([BT]);
  });
  it('ignores invalid candidates and duplicates', () => {
    expect(extractIbans('RO49 AAAA 1B31 0075 9384 0001')).toEqual([]);
    expect(extractIbans(`${BT}\n${BT}`)).toEqual([BT]);
    expect(extractIbans('')).toEqual([]);
  });
  it('names the bank from the RO bank code', () => {
    expect(bankNameFromIban('RO12BTRL0000000000000000')).toBe('Banca Transilvania');
    expect(bankNameFromIban('RO12 RNCB 0000 0000 0000 0000')).toBe('Banca Comercială Română');
    expect(bankNameFromIban('DE89370400440532013000')).toBeNull();
    expect(bankNameFromIban(BT)).toBeNull();
    expect(ibanChecksumOk(BT)).toBe(true);
    expect(ibanChecksumOk('RO49AAAA1B31007593840001')).toBe(false);
  });
  it('reads an EPC payment QR', () => {
    expect(parseEpcQr(`BCD\n002\n1\nSCT\nBTRLRO22\nFirma SRL\n${BT}\nEUR12.50\n\n\nFactura 1`)).toEqual({ iban: BT, bic: 'BTRLRO22', name: 'Firma SRL' });
    expect(parseEpcQr('https://example.com')).toBeNull();
  });
});
