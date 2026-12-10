<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset=".github/logo-light.png">
    <img alt="Storno.ro" src=".github/logo-light.png" width="500">
  </picture>
</p>

---

Mobile app for the [Storno.ro](https://storno.ro) e-invoicing platform. Built with React Native and Expo.

<p>
  <img src="https://img.shields.io/github/package-json/dependency-version/stornoro/storno-mobile-app/react-native?color=%2361dafb" alt="React Native">
  <img src="https://img.shields.io/github/package-json/dependency-version/stornoro/storno-mobile-app/expo?color=%23000020" alt="Expo">
  <a href="http://makeapullrequest.com"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome"></a>
  <img src="https://img.shields.io/github/license/stornoro/storno-mobile-app" alt="License">
</p>

- **Supported iOS versions**: 15.5+
- **Supported Android versions**: 9.0+ (API 28)

## Screenshots

<p align="center">
  <img src=".github/screenshots/home.jpg" alt="Home screen with receivables, income and expenses" width="16%">
  <img src=".github/screenshots/invoices.jpg" alt="Invoice list grouped by month" width="16%">
  <img src=".github/screenshots/invoice-detail.jpg" alt="Invoice with totals, lines and actions" width="16%">
  <img src=".github/screenshots/pos.jpg" alt="Point of sale product grid" width="16%">
  <img src=".github/screenshots/recurring-invoice.jpg" alt="Recurring invoice schedule" width="16%">
  <img src=".github/screenshots/sales-report.jpg" alt="Sales report by month" width="16%">
</p>

The screens show demo data from the development fixtures.

## Features

- Create invoices, proforma invoices, delivery notes, and receipts; cash register / POS with fiscal receipts
- Automatic sync with ANAF e-Factura (SPV), received invoices included
- SPV inbox: ANAF messages (somații, decizii, recipise, certificates) with plain-language summaries, PDF download and push deep links
- Case files (dosare): rental contracts and yearly returns with deadlines, the "to do / at ANAF / answers" feed, rental portfolio, billing with the tenant and timeline (filing happens on the web or through MCP, where the certificate is)
- "Links" card on clients, suppliers, invoices, recurring invoices and SPV messages: everything connected to the record
- Companies and individual persons (CNP): a person gets a dashboard, menu and labels trimmed to what concerns them
- Manage clients, suppliers, and products
- Recurring invoices with automatic generation
- Customizable dashboard widgets; menu search that also finds the rows inside Settings
- Real-time and push notifications
- Multi-company support with quick switching
- Team collaboration with granular permissions
- VAT reports and financial statistics
- Biometric authentication (Face ID / Touch ID)
- Two-factor authentication (MFA) and Passkey support
- Works with the cloud or a self-hosted server (configurable server URL)

## Download

<p>
  <a href="https://apps.apple.com/app/id6761785908">
    <img alt="Download on the App Store" title="App Store" src="https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg" width="140">
  </a>

  <a href="https://play.google.com/store/apps/details?id=com.storno.app">
    <img alt="Get it on Google Play" title="Google Play" src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg" width="140">
  </a>
</p>

## Contributing

Feel free to [file an issue](https://github.com/stornoro/storno-mobile-app/issues) if you find a bug or have a feature request.

If you wish to contribute, please take a look at the [Contributing Guide](https://docs.storno.ro/contributing-guide/mobile-app/setup-guide).

_Storno.ro_ &copy; 2025, Storno.ro — Released under the [Elastic License 2.0 (ELv2)](LICENSE).
