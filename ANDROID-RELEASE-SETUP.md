# CuanBalik Android TWA release setup (Batch 5)

Package ID: `id.rakitlabs.cuanbalik`
Production origin: `https://cuanbalik.vercel.app`

## GitHub Actions secrets required

Add these repository Actions secrets before running **CuanBalik Android TWA (signed APK + AAB)**:

- `CB_KEYSTORE_BASE64`: base64-encoded release JKS file.
- `CB_KEYSTORE_PASSWORD`: keystore password.
- `CB_KEY_ALIAS`: key alias.
- `CB_KEY_PASSWORD`: key password.

Never commit the JKS file or passwords. Keep a secure offline backup of the release keystore; losing it prevents future updates signed with the same app identity.

## Signing certificate fingerprint

After creating the release keystore, obtain its SHA-256 certificate fingerprint with `keytool -list -v -keystore <release.jks> -alias <alias>`. Replace the all-zero fingerprint in `public/.well-known/assetlinks.json` with the exact colon-separated SHA-256 value, commit, and deploy. The fingerprint must match the certificate used to sign the APK/AAB.

## Build

Run the workflow manually from GitHub Actions or push a tag matching `android-v*`. It builds both `assembleRelease` (APK) and `bundleRelease` (AAB), then uploads them as a 30-day artifact.

This repository contains a minimal Android Browser Helper Trusted Web Activity launcher project. It is Gradle-based and uses the same Android TWA runtime library commonly used by Bubblewrap-generated projects. It does not yet publish to Google Play.
