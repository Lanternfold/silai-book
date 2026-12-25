# Silai Book

Offline Android app for small businesses: expenses, invoices (PDF), payments.

- UI and logic: `assets/`
- Android shell and PDF: `src/`
- Build: `./build.sh` (see the header for required packages)

Keep `release.keystore` private and backed up. Updates must be signed with it, or the app has to be uninstalled first (which erases its data). The build script creates a new one if none is present.
