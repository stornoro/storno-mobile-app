# Storno.ro 1.6.2 — release notes

## Store copy (App Store / Google Play)

RO: Butonul Înapoi din antet funcționează pe toate ecranele, chitanțe pentru încasările în numerar, unități de măsură traduse, remedieri de erori.

EN: Header Back button works on every screen, receipts for cash payments, translated units of measure, bug fixes.

## Detailed (internal)

- Navigation: our own header back button on every stack; it goes back when there is a screen underneath and to the tab root otherwise (push notifications, deep links, tab switches), with a larger hit area.
- Payments: issue the chitanță for a cash payment recorded on an invoice and share its PDF.
- Receipts: unit of measure shown in the app language (labels and e-Factura codes).
