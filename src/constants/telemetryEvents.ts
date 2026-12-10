export const INVOICE_EVENTS = {
  CREATED: 'invoice.created',
  ISSUED: 'invoice.issued',
  SENT_EMAIL: 'invoice.sent_email',
  PAYMENT_RECORDED: 'invoice.payment_recorded',
  EXPORTED_PDF: 'invoice.exported_pdf',
  DELETED: 'invoice.deleted',
} as const;

export const CLIENT_EVENTS = {
  CREATED: 'client.created',
  UPDATED: 'client.updated',
  DELETED: 'client.deleted',
} as const;

export const EFACTURA_EVENTS = {
  SUBMITTED: 'efactura.submitted',
  TOKEN_CONNECTED: 'efactura.token_connected',
  SYNC_TRIGGERED: 'efactura.sync_triggered',
} as const;

export const DOCUMENT_EVENTS = {
  PROFORMA_CREATED: 'document.proforma_created',
  RECEIPT_CREATED: 'document.receipt_created',
  DELIVERY_NOTE_CREATED: 'document.delivery_note_created',
} as const;

export const ACCOUNT_EVENTS = {
  LOGGED_IN: 'account.logged_in',
  REGISTERED: 'account.registered',
  COMPANY_SWITCHED: 'account.company_switched',
  LANGUAGE_CHANGED: 'account.language_changed',
  PUSH_ENABLED: 'account.push_enabled',
} as const;
