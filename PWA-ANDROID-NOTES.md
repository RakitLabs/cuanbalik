# FixKembalian PWA / Android TWA notes

- Production origin: https://fixkembalian.vercel.app
- Android application ID: id.rakitlabs.cuanbalik
- Bubblewrap configuration: twa-manifest.json
- PWA manifest: /manifest.webmanifest
- Service worker: /sw.js
- Service worker cache: fixkembalian-static-v2 (same-origin static assets/icons only; never navigations, API responses, auth/session data, or user data).
- Digital Asset Links: public/.well-known/assetlinks.json is an existing production file. Do not regenerate, overwrite, or change its fingerprint as part of this TWA work.
- The signing certificate in GitHub Actions must match the existing fingerprint exactly. The workflow performs this comparison before signing/building.
- The Android launcher includes the FixKembalian FK mark and uses the Android Browser Helper WebView fallback when a verified TWA browser is unavailable.
- Cold-start can only be fully confirmed by installing and launching the resulting APK on a real Android device. CI checks the merged launcher manifest, fallback activity, splash FileProvider, and signed output.
