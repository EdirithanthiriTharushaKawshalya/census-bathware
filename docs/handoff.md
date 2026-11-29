# Census Bathware handoff — 25 November 2026

Implemented in the existing Next.js 16.4.6 scaffold. The repository now includes a responsive public entry, provisioned-account sign-in, explicit setup states, role-aware workspace navigation, protected searchable/filterable catalogue and variants, staff catalogue editing/archiving and private image uploads, customer/representative/offline office ordering, enquiry intake and follow-up, explicit digital invoice issuance, manual payments and cheque clearance/correction, invoice voids, assigned mobile delivery updates, customer balances, collections, monthly comparisons and representative reporting.

The application UI and transaction APIs are implemented, but a connected Supabase project is still required to use persisted business workflows. No-key mode never fabricates a successful write. Guest intake defaults off. Development `/demo` is a separate read-only fictional preview, with a Proxy-level HTTP 404 in production.

## Main folders

- `src/app`: thin public, customer and staff route groups.
- `src/features`: feature-owned views, queries, server actions, validation and accounting rules.
- `src/components/ui`, `src/lib`, `src/types`: shared accessible presentation, configuration/Supabase clients and domain types.
- `supabase`: three versioned migrations, private storage/RLS policies, constrained transaction RPCs, separate optional seed, trusted account provisioning, SQL tests and local CLI configuration.
- `tests`, `scripts`: domain/browser checks and local-only database verification runners.

## Checks actually performed

| Command/check                                                                | Result                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm.cmd run lint`                                                           | Passed, no lint errors.                                                                                                                                                                                                                                                                                                                                                                                                            |
| `npm.cmd run typecheck`                                                      | Passed (`next typegen && tsc --noEmit`).                                                                                                                                                                                                                                                                                                                                                                                           |
| `npm.cmd run format:check`                                                   | Passed.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `npm.cmd test`                                                               | Six focused tests passed, including role restrictions, assignment, duplicate-variant validation, snapshots, payment balances, decimal input and exact large-value display. The Windows runner required execution outside the sandbox because user-information lookup failed inside it.                                                                                                                                             |
| `npm.cmd run build`                                                          | Passed without `.env.local` or Supabase keys.                                                                                                                                                                                                                                                                                                                                                                                      |
| `npm.cmd run dev -- --port 3100`                                             | Started successfully; public HTTP 200.                                                                                                                                                                                                                                                                                                                                                                                             |
| `npm.cmd run test:browser`                                                   | Four headless Chrome checks passed in development: desktop/mobile public page, protected setup redirects, no-key sign-in failure, read-only demo. Desktop/mobile screenshots inspected.                                                                                                                                                                                                                                            |
| `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify-sql.ps1` | Actual migrations and optional seed applied successfully to an isolated PostgreSQL 18.4 cluster with minimal auth/storage test contracts. All 38 SQL assertions passed; fixtures rolled back and cluster stopped. Covers RLS denials, self-privilege denial, authoritative order prices, duplicate writes, invoice snapshots, payment/cheque balances and corrections, delivery assignment, reports, guest gating and rate limits. |
| `npm.cmd start -- --port 3101` plus production browser suite                 | Four browser checks passed with `CENSUS_BROWSER_BASE_URL=http://localhost:3101` and `CENSUS_BROWSER_PRODUCTION=1`: public rendering, setup redirects, no-key login failure and production demo denial.                                                                                                                                                                                                                             |
| `git diff --check` and environment inspection                                | Passed; `.env.local` absent and ignored.                                                                                                                                                                                                                                                                                                                                                                                           |

The SQL assertions used separate fixture identities with simulated JWT subjects, **not live Supabase Auth sessions**. Docker was not running, so no local Supabase stack was available. No remote migrations, seeds, account changes or deployments were performed. Auth login/session refresh, PostgREST relationship loading, Storage upload/signed URLs, concurrent HTTP submission transport and complete connected multi-account browser workflows remain unverified. [Reproducible acceptance steps](verification.md) cover these boundaries. SQL transaction locks and unique constraints implement concurrent duplicate protection; the executed fixture suite checks sequential retries.

## Connect after creating your project

1. `Copy-Item .env.example .env.local`; set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project settings. No secret/service-role key is required.
2. Apply the three files in `supabase/migrations` in filename order using the trusted SQL Editor. Alternatively, when you choose to apply remote changes, run `supabase login`, `supabase link --project-ref YOUR_PROJECT_REF`, `supabase db push --dry-run`, then `supabase db push`. Do not load development seed into production.
3. Disable public Auth signup. Create each individual Auth user through trusted Supabase administration, with their own password. Run `supabase/provision-account.sql` with that user's existing email, full name and intended role to provision the first admin and other test users.
4. Link approved customer rows to customer profiles and create rep assignments using the provisioning script's examples. Provision separate office/accounts and delivery profiles. Optionally load `supabase/seed.sql` on a development project for fictional products/shops, then link its shops to test users.
5. Restart `npm.cmd run dev`; for production, run `npm.cmd run build` again after setting keys, then `npm.cmd start`. Sign in and perform the [connected acceptance checks](verification.md).

Full Windows commands and local database options are in [README](../README.md).

## Missing sources and deferred decisions

`docs/Census_Bathware_Implementation_Specification.pdf` and the supplied logo were absent from the checkout and parent folder. Neither the PDF nor its final page could be inspected. Written requirements were used. The logo was subsequently supplied as `public/census main logo.jpg.jpeg`; `public/census-logo.png` now provides the transparent website branding.

[Business decisions](business-decisions.md) record pending approval for guest access, PIN enrollment, price tiers/tax/currency, credit/cheque/settlement policy, invoice timing/statutory format, warranty, profit costs, stock and native/offline application requirements. There are no invented credit formulas, surcharges, automatic billing, online payments, stock movements or profit figures. Current list screens show up to 500 recent parent records; reports aggregate all permitted database records.

## Subsequent security/performance upgrade

See [security-performance.md](security-performance.md) for the additive fourth migration, server-only Storage key, compressed image/CDN pipeline, login quotas, correction validation and paginated catalogue. The initial handoff above describes the original three-migration delivery; existing projects must apply the new upgrade before using updated sign-in/catalogue/upload flows.

## 29 November 2026: registration, credit and financial summary upgrade

Implemented customer signup with email confirmation and admin review on web/mobile, blue/black/white styling, approved customer trade-credit limits and repayment days, invoice terms/due dates, offline settlement instructions, and separate invoice-term/receipt/outstanding summaries. Financial mutations explicitly refresh affected web pages. Mobile reports reload even when the same dates are reapplied and include a refresh action; app resume reloads screen data.

Verification completed:

- 19 unit tests passed, including registration validation and role capabilities.
- All five migrations and the authorization/registration/credit assertions passed in isolated local PostgreSQL. Tests cover pending access, metadata escalation, confirmed-email approval, credit limits, cheque clearance, partial repayment, reversals, void invoices and overdue totals.
- 8 website browser tests passed, including unconfigured signup failure and responsive registration.
- 10 mobile browser tests passed with mocked Supabase responses, including signup payload, approval, credit controls and unchanged-date report refresh.
- ESLint, website/mobile TypeScript checks and Prettier passed.
- Next.js production build and mobile production build passed. Mobile bundle check found no privileged configuration in 13 text assets. The final mobile build used the existing local project configuration, replacing test-only mocked configuration, and Capacitor sync completed for Android and iOS.
- Registration and mobile financial report screenshots were visually reviewed.

The new migration has **not** been applied to the hosted database. Hosted email/signup settings, production deployment, installed-app updates, and connected multi-user/device acceptance remain required. No APK/IPA was built or distributed in this upgrade. Follow [the rollout guide](registration-credit-rollout.md). Credit is treated as trade credit/pay later, settled offline; card processing is not implemented.
