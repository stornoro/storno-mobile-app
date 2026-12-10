/**
 * Translates English API error messages to Romanian.
 *
 * Backend returns errors in English; this maps them to Romanian for the UI.
 * Already-Romanian messages and unrecognized strings pass through unchanged.
 */

const exactMap: Record<string, string> = {
  // ── Auth / Account ───────────────────────────────────────────────
  'Login failed.': 'Autentificarea a esuat.',
  'Authentication required.': 'Autentificarea este necesara.',
  'Email and password are required.': 'Adresa de email si parola sunt obligatorii.',
  'Email is required.': 'Adresa de email este obligatorie.',

  // ── Outbound email guard ─────────────────────────────────────────
  'Too many emails sent in a short time. Please wait a few minutes and try again.': 'Prea multe emailuri trimise intr-un interval scurt. Asteptati cateva minute si incercati din nou.',
  'Email sending is not available on your plan.': 'Trimiterea de emailuri nu este disponibila pe planul dvs.',
  'The email content was rejected by our abuse filter. Document emails must describe the attached document.': 'Continutul emailului a fost respins de filtrul anti-abuz. Emailurile trebuie sa descrie documentul atasat.',
  'The email body contains HTML that is not allowed.': 'Corpul emailului contine cod HTML nepermis.',
  'The email subject contains characters that are not allowed.': 'Subiectul emailului contine caractere nepermise.',

  // ── Security hardening (Sept 2026) ──────────────────────────────
  'PDF generation is not available on your plan.': 'Generarea PDF nu este disponibila pe planul dvs.',
  'PDF generation is not available for this invoice.': 'Generarea PDF nu este disponibila pentru aceasta factura.',
  'Online payments are not available for this invoice.': 'Platile online nu sunt disponibile pentru aceasta factura.',
  'Recurring invoices are not available on your plan.': 'Facturile recurente nu sunt disponibile pe planul dvs.',
  'Email templates are not available on your plan.': 'Sabloanele de email nu sunt disponibile pe planul dvs.',
  'Bank statements are not available on your plan.': 'Extrasele bancare nu sunt disponibile pe planul dvs.',
  'Payment links are not available on your plan.': 'Linkurile de plata nu sunt disponibile pe planul dvs.',
  'Webhooks are not available on your plan.': 'Webhook-urile nu sunt disponibile pe planul dvs.',
  'Import is not available on your plan.': 'Importul nu este disponibil pe planul dvs.',
  'Backup & restore is not available on your plan.': 'Backup & restaurare nu este disponibil pe planul dvs.',
  'Realtime notifications are not available on your plan.': 'Notificarile in timp real nu sunt disponibile pe planul dvs.',
  'Monthly invoice limit reached for your plan.': 'Limita lunara de facturi a planului dvs. a fost atinsa.',
  'Declaration not found.': 'Declaratia nu a fost gasita.',
  'Proforma invoice not found.': 'Factura proforma nu a fost gasita.',
  'Recurring invoice not found.': 'Factura recurenta nu a fost gasita.',
  'Email template not found.': 'Sablonul de email nu a fost gasit.',
  'Invalid file type. Allowed: PNG, JPG, WEBP.': 'Tip de fisier invalid. Permise: PNG, JPG, WEBP.',
  'A valid public HTTPS URL on port 443 is required.': 'Este necesar un URL public HTTPS valid pe portul 443.',
  'Endpoint URL is not allowed.': 'URL-ul endpoint-ului nu este permis.',
  'SMTP host is not allowed.': 'Serverul SMTP nu este permis.',
  'Connection test failed.': 'Testul de conexiune a esuat.',
  'Test email could not be sent. Check the SMTP host, port, encryption and credentials.': 'Emailul de test nu a putut fi trimis. Verificati serverul SMTP, portul, criptarea si credentialele.',
  'testEmail must be your own address or one of your company addresses.': 'Adresa de test trebuie sa fie adresa dvs. sau una dintre adresele companiei.',
  'Too many connection tests. Please try again later.': 'Prea multe teste de conexiune. Incercati din nou mai tarziu.',
  'Too many webhook test requests. Please try again later.': 'Prea multe teste de webhook. Incercati din nou mai tarziu.',
  'Too many lookups. Please try again later.': 'Prea multe cautari. Incercati din nou mai tarziu.',
  'SMS and WhatsApp notifications require a phone number on your profile and a paid plan.': 'Notificarile SMS si WhatsApp necesita un numar de telefon in profil si un plan platit.',
  'Invalid device token.': 'Token de dispozitiv invalid.',
  'Device token is already registered.': 'Tokenul de dispozitiv este deja inregistrat.',
  'Access denied to channel.': 'Acces interzis la canal.',
  'Custom CSS must be a string.': 'CSS-ul personalizat trebuie sa fie text.',
  'Invalid font family.': 'Font invalid.',
  'Invalid email address.': 'Adresa de email invalida.',
  'Name must not contain links.': 'Numele nu poate contine linkuri.',
  'Name must not contain line breaks.': 'Numele nu poate contine linii noi.',
  'Name must not contain email addresses.': 'Numele nu poate contine adrese de email.',
  'Invalid name.': 'Nume invalid.',

  // ── Entity not found ─────────────────────────────────────────────
  'Invoice not found.': 'Factura nu a fost gasita.',
  'Client not found.': 'Clientul nu a fost gasit.',
  'Supplier not found.': 'Furnizorul nu a fost gasit.',
  'Product not found.': 'Produsul nu a fost gasit.',
  'Company not found.': 'Compania nu a fost gasita.',
  'Delivery note not found.': 'Avizul de insotire nu a fost gasit.',
  'Proforma not found.': 'Proforma nu a fost gasita.',
  'Document series not found.': 'Seria de documente nu a fost gasita.',

  // ── Validation ───────────────────────────────────────────────────
  'Name is required.': 'Numele este obligatoriu.',
  'Name cannot be empty.': 'Numele nu poate fi gol.',
  'CIF is required.': 'CIF-ul este obligatoriu.',
  'CUI is required.': 'CUI-ul este obligatoriu.',
  'County is required.': 'Judetul este obligatoriu.',
  'City is required.': 'Orasul este obligatoriu.',
  'Address is required.': 'Adresa este obligatorie.',
  'Country is required.': 'Tara este obligatorie.',
  'Registration number is required.': 'Numarul de inregistrare este obligatoriu.',
  'Registration number is required for companies.': 'Numarul de inregistrare este obligatoriu pentru companii.',
  'County cannot be empty.': 'Judetul nu poate fi gol.',
  'City cannot be empty.': 'Orasul nu poate fi gol.',
  'Address cannot be empty.': 'Adresa nu poate fi goala.',
  'Country cannot be empty.': 'Tara nu poate fi goala.',
  'Registration number cannot be empty.': 'Numarul de inregistrare nu poate fi gol.',
  'At least one line is required.': 'Este necesara cel putin o linie.',
  'Amount must be positive.': 'Suma trebuie sa fie pozitiva.',
  'Series with this prefix already exists.': 'Exista deja o serie cu acest prefix.',
  'Bank account with this IBAN already exists.': 'Exista deja un cont bancar cu acest IBAN.',
  'ANAF lookup failed.': 'Cautarea ANAF a esuat.',
  'CUI not found in ANAF.': 'CUI-ul nu a fost gasit in ANAF.',

  // ── Field-specific ─────────────────────────────────────────────
  'Field "prefix" is required.': 'Campul "prefix" este obligatoriu.',
  'Field "name" is required.': 'Campul "nume" este obligatoriu.',
  'Field "iban" is required.': 'Campul "IBAN" este obligatoriu.',

  // ── Permissions ────────────────────────────────────────────────
  'Access denied.': 'Acces interzis.',
  'Forbidden.': 'Acces interzis.',
  'Permission denied.': 'Permisiune refuzata.',

  // ── Receipt refund ─────────────────────────────────────────────
  'Only issued receipts can be refunded.': 'Doar bonurile emise pot fi rambursate.',
  'A refund receipt cannot itself be refunded.': 'Un bon de rambursare nu poate fi rambursat.',
  'Receipt has already been refunded.': 'Bonul a fost deja rambursat.',
  'Selected line does not belong to this receipt.': 'Linia selectata nu apartine acestui bon.',
  'Refund quantity must be positive.': 'Cantitatea de rambursat trebuie sa fie pozitiva.',
  'Select at least one line to refund.': 'Selectati cel putin o linie pentru rambursare.',
};

/** Templated messages where the prefix is enough to identify the cause; the
 *  numeric/free-text tail is preserved as-is so users still see the relevant numbers. */
const prefixMap: Array<{ pattern: RegExp; format: (match: RegExpMatchArray) => string }> = [
  {
    pattern: /^(.+) is not one of your clients\. Add the address to a client before emailing it\.$/,
    format: (m) => `${m[1]} nu este unul dintre clientii dvs. Adaugati adresa la un client inainte de a trimite emailul.`,
  },
  {
    pattern: /^A document email can have at most (\d+) recipients \(to, cc and bcc combined\)\.$/,
    format: (m) => `Un email poate avea cel mult ${m[1]} destinatari (to, cc si bcc la un loc).`,
  },
  {
    pattern: /^Daily email limit reached \((\d+) document emails per 24 hours on your plan\)\.$/,
    format: (m) => `Limita zilnica de emailuri a fost atinsa (${m[1]} emailuri de documente la 24 de ore pe planul dvs.).`,
  },
  {
    pattern: /^Requested quantity \(([^)]+)\) exceeds remaining refundable quantity \(([^)]+)\) for line "(.+)"\.$/,
    format: (m) => `Cantitatea ceruta (${m[1]}) depaseste cantitatea ramasa de rambursat (${m[2]}) pentru linia "${m[3]}".`,
  },
];

/**
 * Translates an English API error message to Romanian.
 * Already-Romanian messages pass through unchanged.
 */
export function translateApiError(message: string): string {
  if (!message) return message;
  if (exactMap[message]) return exactMap[message];
  for (const { pattern, format } of prefixMap) {
    const m = message.match(pattern);
    if (m) return format(m);
  }
  return message;
}

/**
 * Extract error message from an Axios error response.
 */
export function extractApiError(err: any): string {
  const msg = err?.response?.data?.error || err?.message || '';
  return translateApiError(msg);
}
