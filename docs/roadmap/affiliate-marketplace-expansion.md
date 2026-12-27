# Affiliate marketplace expansion

Status: TikTok Smart Link routing is enabled in **experimental mode**. TikTok commission attribution/reconciliation is **not verified**. Shopee, Lazada, and Blibli remain the established active marketplaces. Tokopedia remains backlog-only.

## Established production marketplaces (unchanged)

- Shopee affiliate program ID: `11393331057`
- Lazada affiliate program ID: `493630302`
- Blibli affiliate program ID: `6a7b694de0bc110921e8e46a`

Their existing selectors, affiliate configuration, host rules, and redirect behavior must remain unchanged.

## TikTok Shop — experimental

- Affiliate reference ID: `7719901176270963732`
- UI label: **TikTok Shop — Eksperimental (belum terverifikasi rekonsiliasi komisi)**
- Smart Link and batch link generation: enabled for controlled testing.
- `affiliate_configs.is_active`: `true` (routing enabled).
- `affiliate_configs.commission_verified`: `false` (commission reconciliation not verified).
- Use only the creator's official affiliate/share link copied from TikTok Shop. A normal product URL may not carry affiliate attribution.
- CuanBalik records its own redirect click; this is not proof that TikTok attributed a sale or will pay commission.

Official TikTok materials describe shareable, trackable affiliate links and creator-side performance reporting:
- [TikTok Shop Partner Center — Affiliate integration](https://partner.tiktokshop.com/docv2/page/affiliate-integration)
- [TikTok Shop — Sharable affiliate links for creators](https://seller-us.tiktok.com/university/essay?knowledge_id=4308436637255466)

### TikTok Worker allowlist

Only these exact HTTPS hostnames are accepted for TikTok routing:

- `tiktok.com`
- `www.tiktok.com`
- `shop.tiktok.com`
- `vt.tiktok.com`
- `vm.tiktok.com`

TikTok validation is exact-host only (no wildcard or suffix matching), rejects URL credentials, and rejects non-default ports. HTTP URLs and lookalike hosts such as `tiktok.com.example.org` are rejected. The Worker calls `resolve_tracking_click` before destination validation and redirect so the click is recorded first.

The host list is intentionally narrow. Add another TikTok hostname only after verifying it against official TikTok Shop affiliate documentation and a real affiliate-link redirect chain; do not infer hosts from arbitrary submitted URLs.

### Experimental limitations

1. TikTok commission rates and reconciliation against exported order reports have not been verified for this account.
2. No automated TikTok link generation or commission import is claimed by this release.
3. The affiliate reference ID is configuration metadata; it does not rewrite a normal product URL into a commission-bearing link.
4. Keep TikTok cashback/commission amounts out of approved/paid reporting until order attribution and reconciliation are validated.
5. The UI must retain the experimental warning anywhere TikTok links are generated.

## Tokopedia — backlog only

Tokopedia is not available in production selectors, link generation, database configuration, or Worker routing. Do not add it until the official affiliate account, tracking mechanism, and redirect chain are verified.

## Configuration and security notes

The live `affiliate_configs` table stores the existing `affiliate_id` field. A `commission_verified` boolean now defaults to `true` for existing rows; the TikTok row is explicitly `false`. Secrets/API credentials must never be stored in this table.

For any future marketplace:
1. Verify the official affiliate account and program ID.
2. Confirm the link-generation and attribution requirements using official documentation.
3. Capture real affiliate-link redirect chains and review every destination host.
4. Allowlist only exact HTTPS hosts required by those links; block credentials, non-HTTPS URLs, non-default ports where strict validation is required, and lookalike hostnames.
5. Confirm click logging occurs before redirect.
6. Test valid links, spoofed hosts, wrong-marketplace hosts, credentials, HTTP URLs, and tracking attribution.
7. Keep commission reconciliation explicitly unverified until marketplace reports match tracked orders.

This release adds TikTok only as an experimental Smart Link destination. It does not change Shopee, Lazada, or Blibli behavior and does not enable Tokopedia.
