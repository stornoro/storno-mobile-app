export function formatMoney(amount: string | number, currency: string = 'RON'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '0,00 ' + currency;
  return num.toLocaleString('ro-RO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + ' ' + currency;
}

/** Quantity without trailing zeros: "1", "2,5", "1.000". */
export function formatQuantity(quantity: string | number | null | undefined): string {
  const num = typeof quantity === 'string' ? parseFloat(quantity) : quantity;
  if (num == null || isNaN(num)) return '0';
  return num.toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
}

/** VAT rate without trailing zeros, in the UI language: "21%", "5,5%" in ro, "5.5%" in en. */
export function formatVatRate(rate: string | number | null | undefined, language: string = 'ro'): string {
  const num = typeof rate === 'string' ? parseFloat(rate) : rate;
  if (num == null || isNaN(num)) return '0%';
  const locale = language.toLowerCase().startsWith('ro') ? 'ro-RO' : 'en-GB';
  return num.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + '%';
}

export function formatNumber(num: number): string {
  return num.toLocaleString('ro-RO');
}

/** Allow only digits and at most one decimal point */
/** Shows a stored dot-decimal string the way the Romanian keyboard types it; `sanitizeDecimal` reads it back. */
export function decimalInput(text: string): string {
  return text.replace('.', ',');
}

export function sanitizeDecimal(text: string): string {
  let result = '';
  let hasDot = false;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      result += ch;
    } else if ((ch === '.' || ch === ',') && !hasDot) {
      result += '.';
      hasDot = true;
    }
  }
  return result;
}
