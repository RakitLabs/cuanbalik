# Affiliate marketplace expansion backlog

Status: backlog only — not enabled in production.

## Current production scope (keep unchanged)

- Shopee affiliate program ID: `11393331057`
- Lazada affiliate program ID: `493630302`
- Blibli affiliate program ID: `6a7b694de0bc110921e8e46a`

Do not add TikTok or Tokopedia to marketplace selectors, link generation, Smart Link routing, or production database configuration until the corresponding official affiliate accounts are active and their tracking requirements have been verified.

## Future configuration shape: `affiliate_configs`

When the next marketplace is approved, prefer a data-driven configuration record rather than hard-coding marketplace IDs across UI and routing code. Proposed fields:

| Field | Purpose |
| --- | --- |
| `id` | UUID primary key |
| `marketplace` | Stable internal key, e.g. `tiktok` or `tokopedia` |
| `affiliate_program_id` | Official program/account identifier |
| `display_name` | User-facing marketplace name |
| `is_enabled` | Explicit activation gate; default false |
| `tracking_mode` | Documented tracking/link-generation mechanism |
| `allowed_hosts` | Reviewed HTTPS destination hostnames for this marketplace |
| `created_at`, `updated_at` | Audit timestamps |

Security and rollout requirements:

1. Keep secrets/API credentials out of this table; store them only in a secrets manager or protected environment variables.
2. Do not enable a marketplace until the official affiliate account is active, the program ID is confirmed, and sample affiliate links have been validated.
3. UI availability and backend routing must both check the same enabled configuration; hiding a selector alone is not an access control.
4. Only exact official HTTPS hosts and their intended subdomains may be allowlisted. Do not accept arbitrary redirect hosts or user-supplied allowlist entries.
5. Add tests for valid short links, lookalike domains, wrong-marketplace hosts, non-HTTPS URLs, and tracking/click attribution before enabling traffic.

## Future Worker allowlist proposal (not deployed)

Candidate hosts to research and verify with official program documentation before any production change:

- TikTok Shop: no host approved yet.
- Tokopedia: no host approved yet.

Do not guess or pre-authorize domains. Once official affiliate links are issued, capture their real redirect chains, confirm ownership and purpose of each hostname, then add only the minimum required hosts to the Worker allowlist in a separate reviewed change.

## Activation checklist

- [ ] Official affiliate account active and approved.
- [ ] Program ID verified from the affiliate dashboard.
- [ ] Official link-generation and attribution rules documented.
- [ ] Sample links and redirect chain verified.
- [ ] Exact HTTPS destination hosts reviewed.
- [ ] `affiliate_configs` migration and seed prepared with `is_enabled = false`.
- [ ] UI, link generator, and Worker tests pass.
- [ ] Explicit release approval before setting `is_enabled = true`.

This document is planning only. It does not change Supabase schema/data, production UI, or Worker routing.
