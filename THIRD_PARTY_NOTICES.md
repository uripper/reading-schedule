# Third-Party Notices

Bartleby's own source code is licensed under the Zero-Clause BSD license
(`0BSD`); see `LICENSE`. The third-party material below keeps its own license.
Full license texts ship with the app in `apps/bartleby/frontend/public/assets/licenses/`.

## Bundled fonts

Licensed under the SIL Open Font License, Version 1.1. Each font's license
file is `apps/bartleby/frontend/public/assets/licenses/OFL-<family>.txt`.

| Family | Files | License file |
|---|---|---|
| Grenze | `grenze-*` | `OFL-grenze.txt` |
| Ruda | `ruda-*` | `OFL-ruda.txt` |

## Icons

The UI icons in `apps/bartleby/frontend/public/assets/icons/` (wired up in
`apps/bartleby/frontend/styles/icons.css`) are Lucide icons, stroke width
adjusted, licensed under the ISC License (`ISC-lucide.txt`); portions are
from Feather (MIT). Source: https://lucide.dev

## Certificate data

The Android app bundles the Mozilla root certificate list from the
`webpki-root-certs` crate to check HTTPS connections. The data is licensed
under the Community Data License Agreement – Permissive, Version 2.0
(`CDLA-Permissive-2.0-webpki-root-certs.txt`). Source:
https://github.com/rustls/webpki-roots

## Package dependencies

npm and Cargo dependencies keep the licenses declared in their own package
metadata. All of them allow use in permissively licensed software:

- Most are MIT, Apache-2.0, BSD, ISC, Zlib, Unicode-3.0, or dual-licensed
  among these.
- `lightningcss` (npm) and `cssparser`, `cssparser-macros`, `selectors`,
  `dtoa-short`, `option-ext` (Cargo) are MPL-2.0. MPL-2.0 is file-level
  copyleft: it covers those packages' own files only and does not affect
  Bartleby's license. Bartleby does not modify them.
- `node-forge` (`BSD-3-Clause OR GPL-2.0`) and `r-efi`
  (`MIT OR Apache-2.0 OR LGPL-2.1-or-later`) are used under their permissive
  options.

To re-audit, run `pnpm licenses list -r --prod` and
`cargo metadata --format-version 1` for each Cargo manifest.
