# Storno.ro 1.8.0 — release notes

## Store copy (App Store / Google Play)

RO: Semnare de la distanță: semnezi documente PDF din telefon, cu tokenul conectat la calculator. Remedieri de erori.

EN: Remote signing: sign PDF documents from your phone, with the token plugged into your computer. Bug fixes.

## Detailed (internal)

- Remote signing (menu, "Semnare de la distanță"): pick PDF files, confirm with the phone's own authentication, type the token PIN. The document is signed on the computer where the Storno agent runs and the token is plugged in. Paid plans, agent 1.11.0 or newer.
- The PIN is sealed on the phone for the computer's key. The first time, a short code is compared with the one on the computer.
- New native module: expo-crypto.
