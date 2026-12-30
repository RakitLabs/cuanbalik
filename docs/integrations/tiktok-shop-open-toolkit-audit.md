# TikTok Shop Open Toolkit audit — CuanBalik

Status: research/audit only. No production code, database, Worker, marketplace IDs, or Android workflow changed.

## What was inspected

- `src/App.tsx`: the current `createLink()` validates the pasted HTTPS URL and marketplace host, calls Supabase RPC `create_tracking_click`, then returns the CuanBalik Worker URL `/r/cb_...`. It does not call TikTok APIs or create a new affiliate URL.
- `workers/smart-link-router/src/index.js`: the Worker is a redirect-only service. It resolves a stored destination through Supabase, validates the destination host, records the redirect, and returns HTTP 302. Do not put TikTok Partner API credentials in the browser or turn this public redirect endpoint into an unauthenticated link-generation endpoint.
- `supabase/migrations/010_add_tiktok_experimental_marketplace.sql` and `011_seed_tiktok_experimental_config.sql`: TikTok is enabled for experimental routing, with affiliate reference `7719901176270963732` and `commission_verified=false`. This metadata does not rewrite URLs or prove commission attribution.
- `package.json`: the app is a Vite/React project; the TTS Toolkit CLI is not a project dependency.

## Toolkit status

The official Partner Center announcement for TTS Open Toolkit v0.2.0 documents:
- Node.js 18.17+ and npm.
- Install: `npm install -g @tts-open-toolkit/cli@0.2.0`.
- Version check: `tts_open_toolkit version`.
- Project skill install: `tts_open_toolkit skill add --scope project`.
- Public knowledge search example: `tts_open_toolkit knowledge search --query "order status webhook" --json`.
- Partner Center login: `tts_open_toolkit auth login`.

The CLI has not been installed or executed in this environment. This audit used the official public Partner Center documentation directly; it must not be represented as a successful Toolkit CLI run.

## Official API findings

### TikTok Shop Creator sharing link API

Official API page: [Generate General Sharing Links (202505)](https://partner.tiktokshop.com/docv2/page/generate-general-sharing-links-202505)

- Method/path: `POST /affiliate_creator/202505/affiliate_sharing_links/general_publishers/generate_batch`
- Required scope: `creator.affiliate.share_link.read`
- Requires a creator access token in `x-tts-access-token`; the creator token is distinct from a seller token.
- API app key, timestamp, and request signature are required.
- Request material type currently must be `PRODUCT`.
- The documentation says the material must be included in the campaign; where applicable, pass the campaign ID.
- For TikTok Shop, omit `link_type` or use the TikTok option; use the returned `sharing_link` for external sharing. The returned `deep_link` is for opening in the TikTok app.
- Do not rely on `one_link`: Partner Center announced it will return an empty string for TikTok Shop product links from 2027-01-29 10:00 UTC+8. Use `sharing_link` for external sharing.
- This API generates links under the authorized creator identity. It is the legitimate route to test CuanBalik's own creator attribution; manually editing `user_id`, `checksum`, or `encode_params` in a copied URL is not a supported substitute.

### Tokopedia limitation

The same API page says `link_type: "TOKO"` is for **Tokopedia agencies**. In that mode, the response returns the Tokopedia product URL in `sharing_link` and omits `deep_link` and `one_link`.

Therefore, a TikTok social-account affiliate registration alone does not establish that this creator account is eligible to call the Tokopedia `TOKO` flow. Do not promise Tokopedia API generation until Partner Center confirms this app/account has that entitlement. Keep Tokopedia experimental.

### Creator authorization

Official guide: [Creator authorization guide](https://partner.tiktokshop.com/docv2/page/678e3a362dccb8030ea6f98c)

- The app must be created and API access enabled in Partner Center.
- Enable/request the Creator scope `creator.affiliate.share_link.read`.
- Create an OAuth creator authorization URL using the app key and a server-generated, unpredictable, single-use `state`.
- The creator signs in and approves; callback returns a short-lived `code` and `state`.
- Validate state, exchange code for tokens, and verify `code == 0`, `user_type == 1`, and the granted scope contains `creator.affiliate.share_link.read`.
- Creator tokens and seller tokens are different and must not be interchanged.

## Recommended implementation (not yet implemented)

1. Complete Partner Center app creation, API access review, and creator-scope approval.
2. Authorize the owner's creator account and verify `user_type=1` plus the exact granted scope.
3. Keep app secret, creator access token, and refresh token server-side only. Never add them to Vite `VITE_*` variables, browser code, Git, logs, or chat.
4. Add a separately authenticated backend link-generation endpoint. It must validate the signed-in CuanBalik member, marketplace, product/material ID, eligibility/campaign requirements, request limits, and TikTok API response.
5. For TikTok Shop, store the API-generated `sharing_link` as the redirect destination and then call the existing `create_tracking_click` flow. Preserve the current Worker redirect architecture.
6. For Tokopedia, only enable `link_type: "TOKO"` after written/documented Partner Center entitlement is confirmed for this app/account.
7. Preserve Shopee, Lazada, Blibli, existing IDs, existing click history, and current experimental warning. Keep `commission_verified=false` until actual affiliate reporting confirms attribution.
8. Test with an eligible product and the owner's creator account; confirm both product identity and creator-side affiliate reporting. A successful HTTP redirect alone is not proof of commission.

## Blockers before implementation

- No Partner Center app key/app secret supplied or confirmed.
- App creation/API access approval not confirmed.
- Creator scope approval not confirmed.
- Creator OAuth authorization and token exchange not completed.
- Tokopedia agency entitlement not confirmed.
- Product/material eligibility and campaign requirements must be verified for the sample product before assuming its product URL can be converted.

## Sources

- [TTS Open Toolkit v0.2.0 announcement](https://partner.tiktokshop.com/docv2/page/p8vdf9g6)
- [Generate General Sharing Links (202505)](https://partner.tiktokshop.com/docv2/page/generate-general-sharing-links-202505)
- [Creator authorization guide](https://partner.tiktokshop.com/docv2/page/678e3a362dccb8030ea6f98c)
- [Affiliate sharing link API deprecation notice](https://partner.tiktokshop.com/docv2/page/vl95my1u)
