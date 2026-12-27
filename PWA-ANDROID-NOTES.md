# CuanBalik PWA / Android TWA notes

- Production origin: https://cuanbalik.vercel.app
- Android application ID: id.rakitlabs.cuanbalik
- PWA manifest: /manifest.webmanifest
- Service worker: /sw.js
- Service worker caches only same-origin static files under /assets/ and /icons/. It does not cache navigations, API responses, auth/session data, or cross-origin requests.
- IMPORTANT: public/.well-known/assetlinks.json currently contains an all-zero SHA-256 placeholder. It is intentionally not a valid signing fingerprint. Replace it with the SHA-256 fingerprint of the exact release signing certificate generated/selected in Batch 5 before expecting Android App Links / TWA verification to pass.
- Keep the Android package ID exactly id.rakitlabs.cuanbalik across Bubblewrap/Gradle and assetlinks.json.
