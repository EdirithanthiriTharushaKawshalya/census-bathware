# Registration, trade credit and financial report rollout

This upgrade changes both the Next.js website and the bundled Capacitor app to a blue, black and white theme. It adds customer self-registration, admin account approval, controlled trade credit and cash/credit summaries. No remote database or hosting changes are applied by the code changes alone.

## Apply to an existing project

1. Back up the database using your existing process. If the four earlier migrations are already installed, apply `202611290001_registration_and_credit.sql` followed by `202611290002_manual_account_approval.sql` from `supabase/migrations/` in the trusted Supabase SQL Editor. If the registration and credit migration is already installed, apply only the manual approval migration. For a new database, apply all six migrations in filename order. Do not rerun old migrations or demo seeds against production.
2. In Supabase Authentication, allow email signup, turn off Confirm email, and set the minimum password length to 12. Signup needs no confirmation email or redirect configuration. Keep anonymous sign-in disabled. Local `supabase/config.toml` has matching email settings; changing that file does not change a hosted project.
3. Keep an existing active admin account. If none exists, create the Auth user and provision the first admin through `supabase/provision-account.sql`. Never derive staff roles from registration metadata. Existing manually provisioned users continue to work.
4. Deploy the website after the migration. Rebuild and sync the mobile app with `npm.cmd run mobile:sync`, then build/distribute the native packages through the existing release process. Existing installed apps do not gain the new interface until updated. No new server secret is required for registration or finance.
5. As accounts, management or admin, open **Customer credit** and explicitly approve each business's limit and repayment days. All customers start with new credit disabled. Existing issued credit invoices retain their original amount and are included in credit exposure; their historical due dates remain unknown and are excluded from overdue totals.

## Customer and administrator flow

The customer chooses **Create a trade account** on the sign-in page or **Create a trade account** in the phone app, enters business details and chooses a password. Auth handles signup rate limits. A database trigger creates only a customer profile with `active=false`, an unapproved shop, and a pending application. User-supplied `role` or `active` fields cannot grant access. The customer stays on the registration screen and sees a completion message explaining that an administrator will contact them.

An active admin opens **Account approvals**, contacts the customer using their submitted details, selects approve or reject, and records a reason. The decision atomically updates profile activity, shop approval and application status, and records an audit entry. Customers sign in again after approval. Rejected requests remain inactive. The app does not send approval notification emails; the customer-facing instructions explain when to try signing in again. Staff access and rep assignments remain trusted administrative operations.

## Trade credit and settlement

“Credit” means business credit / pay later. There is no card-payment gateway. Credit orders require enabled credit for that customer. Accounts, management and admins control the limit and repayment days. At invoice issuance the database locks the customer, checks all current issued unpaid invoices against the limit, and snapshots invoice terms and due date. Requested, uninvoiced orders do not reserve credit; staff may need to resolve competing orders at issuance. Cash invoices are due on receipt.

The customer pays the office by cash, bank transfer or cheque, quoting the invoice reference. Authorized billing staff verify the receipt and record it against the invoice. Partial payments are supported. Bank transfers must be confirmed before recording them as received; the payment note can hold the transfer/reference details. Pending cheques reserve payment capacity and remain outstanding until accounts explicitly clears them. Bounced/voided payments do not count as receipts. Payments and invoice corrections retain audit history. Turning off credit stops new credit purchases without erasing debt or changing existing invoice terms.

## Report definitions

- **Cash / credit sales:** issued, non-void invoice values in the selected issue-date range, classified by snapshotted invoice terms. A cash-term invoice is not proof of receipt.
- **Cash, bank and cheque receipts:** currently cleared payments in the selected payment-date range, excluding void invoices. Clearing an older cheque changes the report for its recorded payment date; this is not a historical bank statement.
- **Cash / credit outstanding:** all current issued invoice balances, less cleared payments, independent of the date filter. Pending cheques do not reduce debt.
- **Overdue credit:** current unpaid credit invoices with a known due date before today. Existing historical invoices without agreed dates are not classified as overdue.
- **Ordered, invoiced and fulfilled:** existing independent measures remain. Fulfilment is the current fulfilled quantity on orders created in the range, not a dispatch-date measure.

Reports aggregate over all permitted database records, not the capped list screens. Existing database timezone semantics are retained. Web mutations explicitly invalidate affected billing, collection, report, order and invoice pages. Mobile reloads reports on navigation, app resume, applying dates (even unchanged dates), or **Refresh report**. Other already-open devices need to refresh to see external changes.

## Connected acceptance checks

1. Register on web and phone. Check that the completion message appears on the same screen. Before approval, verify both interfaces and direct RPCs deny catalogue, orders and financial reports. Check that requesting a staff role through metadata still creates only an inactive customer.
2. Approve as admin after contacting the customer, then sign in again. Reject another application and confirm it remains inaccessible. Accounts/office/customer roles must not approve accounts. Check the review audit history.
3. Approve a realistic credit limit and days. Place a credit order, issue the invoice, and verify the due date. Check invoices above the remaining limit are refused. Test two competing invoice issuances for the same customer; only exposure within the limit should be issued.
4. Record cash and bank instalments and a pending cheque. Verify cash/credit sales stay classified by invoice terms, receipts by method, and outstanding balances reduce only on clearance. Clear/bounce/void a cheque and reverse a payment; verify the totals and audit history. Void an eligible invoice and verify it disappears from sales and debt.
5. Compare summary totals to the ledger across different order, issue and payment dates. Refresh mobile using unchanged dates and after resuming the app. Revisit already-open web reports after a mutation. Test customer/rep isolation and a separate staff account.

Local PostgreSQL tests exercise the real migrations and RLS with minimal Auth/Storage test schemas. Browser tests mock mobile Auth/PostgREST and test the unconfigured website. They do not verify a hosted Supabase email service, SSR cookies, PostgREST relationship inference or physical devices; the connected checks above remain necessary before release.
