# ButtercuPQ Mobile

**A post-quantum hardened, actively maintained fork of the [Buttercup](https://github.com/buttercup/buttercup-mobile) mobile app, for Android.**

[![Latest release](https://img.shields.io/github/v/release/still-coding/buttercupq-mobile?label=latest)](https://github.com/still-coding/buttercupq-mobile/releases) [![Tests](https://github.com/still-coding/buttercupq-mobile/actions/workflows/test.yml/badge.svg)](https://github.com/still-coding/buttercupq-mobile/actions/workflows/test.yml) ![Licence: GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-blue)

![Vault screen](bcup-1.png) ![Entry screen](bcup-2.png)

_Screenshots of the original Buttercup app; ButtercuPQ looks the same apart from its name._

Part of ButtercuPQ: this Android app, the [desktop app](https://github.com/still-coding/buttercupq-desktop) for Linux and Windows, the [core library](https://github.com/still-coding/buttercupq-core) and [iocane](https://github.com/still-coding/iocane), its encryption library.

## In honour of Buttercup

ButtercuPQ exists because of [Buttercup](https://github.com/buttercup), the free and open-source password manager created by [Perry Mitchell](https://github.com/perry-mitchell) and [Sallar Kaboli](https://github.com/sallar) and built over many years with its contributors and backers. This app's screens, its vault model and most of its code are their work. The original project [has ended](https://gist.github.com/perry-mitchell/43ebfcec4d874b77a704be1d4f2262e6) and its repositories are archived; the name ButtercuPQ is meant as a tribute, with PQ for post-quantum.

ButtercuPQ is an **independent fork**. It is not affiliated with or endorsed by the original Buttercup authors. Please don't send them questions about it: open an issue [here](https://github.com/still-coding/buttercupq-mobile/issues) instead.

## What's different from Buttercup

**Hardened**

* **Vault format C**: opens and saves vaults upgraded on the [desktop app](https://github.com/still-coding/buttercupq-desktop) (Argon2id, XChaCha20-Poly1305, post-quantum X-Wing key slots, signed key changes). Old or forged copies of a vault are detected instead of opened, and Argon2id settings beyond what a phone can handle are refused rather than allowed to hang the app.
* **Security audits**, with every finding fixed or documented. Dropbox tokens are sent only in request headers, vaults are hidden from screenshots, screen recording and the app-switcher preview, autofill only opens vaults with the settings you approved, and copied passwords are marked sensitive so Android doesn't show them.
* **Smaller attack surface**: no Google Drive, WebDAV or site-icon requests; current dependencies with no deprecated or known-vulnerable packages in the app.

**Maintained**: current React Native toolchain, CI that builds and tests every change, and signed release APKs built in CI.

Features kept from Buttercup: on-device encryption, auto-lock, offline read-only access, adding and editing entries, a password generator, one-time codes (TOTP), biometric unlock and Android autofill.

## Compatibility with Buttercup

* Opens your existing Buttercup vaults (`.bcup`, formats A and B) from Dropbox or local files, and keeps them in that format.
* Format C vaults open only in ButtercuPQ, not in the original Buttercup apps.
* The package is `com.buttercup.pq`, so ButtercuPQ installs **next to** the original Buttercup app instead of replacing it, and updates earlier "Buttercup PQ" builds of this fork in place.

## Install

Download `buttercupq-<version>.apk` from the latest [release](https://github.com/still-coding/buttercupq-mobile/releases) and install it (allow installs from your browser or file manager when Android asks). Check the file against `SHA256SUMS` in the release first. Android only installs updates signed with the same key, so later versions update in place.

Android phones are supported; tablets aren't tested. iOS isn't supported by this fork (the original app's iOS project was removed).

## Development

You need Node.js 22, JDK 17 and the Android SDK (see the [React Native environment guide](https://reactnative.dev/docs/set-up-your-environment)).

```shell
npm install
npm test            # jest
npm run android     # run on an emulator or a USB-connected phone
```

A release APK is built with `cd android && ./gradlew assembleRelease`; signing reads `BCUP_KEYSTORE_FILE`, `BCUP_KEYSTORE_PASSWORD` and `BCUP_KEY_ALIAS` from the environment.

Gradle checks every downloaded Maven artifact against `android/gradle/verification-metadata.xml` (SHA-256 or a trusted PGP key, keys in `verification-keyring.keys`). After changing a native dependency, regenerate both files and review the diff:

```
cd android && ./gradlew --write-verification-metadata pgp,sha256 --export-keys \
    :app:testDebugUnitTest :app:assembleRelease :app:assembleDebug -Pbcup.unsigned
```

Then put `<key-servers enabled="false"/>` back under `<configuration>` if the regeneration dropped it.

Issues and pull requests are welcome [here](https://github.com/still-coding/buttercupq-mobile/issues). Report security problems privately: see [SECURITY.md](SECURITY.md).

## Credits and licence

* **Buttercup** by Perry Mitchell, Sallar Kaboli and [all its contributors](https://github.com/buttercup/buttercup-mobile/graphs/contributors). Thank you.
* **ButtercuPQ** fork, post-quantum work and maintenance: [still-coding](https://github.com/still-coding).

Licensed under the [GNU GPL v3](LICENSE), like the original.
