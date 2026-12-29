# FixKembalian Android TWA release setup

Package ID: `id.rakitlabs.cuanbalik`
Production origin: `https://fixkembalian.vercel.app`
Bubblewrap configuration: `twa-manifest.json`

## Existing GitHub Actions signing secret names

The existing workflow references these repository Actions secrets (values are never printed or changed):

- `CB_KEYSTORE_BASE64`
- `CB_KEYSTORE_PASSWORD`
- `CB_KEY_ALIAS`
- `CB_KEY_PASSWORD`

The workflow validates that all four are present, restores the existing keystore in the ephemeral runner, and compares its certificate SHA-256 with the existing `public/.well-known/assetlinks.json`. A mismatch stops the build. Do not rotate or replace signing material as part of this PR.

## Build and safety checks

The existing Android Browser Helper project is built with JDK 17, Android SDK 35, and Gradle. Bubblewrap CLI validates the live PWA before the Android project is built. The workflow builds signed APK and AAB, checks the merged TWA manifest and WebView fallback, verifies signatures, and uploads both files as a 30-day artifact.

The workflow runs for this draft pull request. It does not publish to Google Play and does not modify `assetlinks.json`, signing secrets, or the keystore in the repository.

A successful CI build is not a substitute for installing the APK on a physical Android device. Perform one cold-start test after downloading the artifact.
