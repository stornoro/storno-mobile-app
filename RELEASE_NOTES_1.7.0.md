# Storno.ro 1.7.0 — release notes

## Store copy (App Store / Google Play)

RO: Interfață nouă pe toate ecranele, cu liste grupate și bară de navigare flotantă. Modulele dezactivate pe web dispar și din aplicație. Remedieri de erori.

EN: New look on every screen, with grouped lists and a floating tab bar. Modules turned off on the web are hidden in the app too. Bug fixes.

## Detailed (internal)

- Redesign: every screen is built from one shared component set (buttons, rows, sections, sheets, forms), lists are grouped, the tab bar floats, notifications moved out of the tabs.
- Romanian texts have diacritics.
- Modules: a module turned off for the company on the web is hidden on every screen, and its links redirect to the home screen. The POS tab shows only when the POS and receipts modules are on.
- Client with an existing CUI: the app says the client already exists.
- Delivery notes: the reason a note was not sent to e-Transport is shown.
- Statements for invoices that were already overdue.
- Fix: the unread notifications count could crash the home screen.
