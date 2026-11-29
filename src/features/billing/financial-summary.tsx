import { money } from "./money";
export function FinancialSummary({
  data,
  mobile = false,
}: {
  data:
    | { cash_sales_minor: string; credit_sales_minor: string }
    | {
        cash_received_minor: string;
        bank_received_minor: string;
        cheque_received_minor: string;
        credit_outstanding_minor: string;
        cash_outstanding_minor: string;
        overdue_credit_minor: string;
      };
  mobile?: boolean;
}) {
  const sales = "cash_sales_minor" in data;
  const rows = sales
    ? [
        ["Cash terms: invoiced in period", data.cash_sales_minor],
        ["Credit terms: invoiced in period", data.credit_sales_minor],
      ]
    : [
        ["Cash received in period", data.cash_received_minor],
        ["Bank transfers in period", data.bank_received_minor],
        ["Cleared cheques in period", data.cheque_received_minor],
        ["Credit outstanding now", data.credit_outstanding_minor],
        ["Cash terms outstanding now", data.cash_outstanding_minor],
        ["Overdue credit now", data.overdue_credit_minor],
      ];
  return (
    <section aria-label="Cash and credit summary">
      <h2>Cash & credit summary</h2>
      <p>
        {sales
          ? "Sales are classified by invoice terms. Cash terms do not mean payment has been received."
          : "Receipts use payment dates and current clearance states. Outstanding balances are current across all dates. Pending cheques remain unpaid. Historical credit without an agreed due date is excluded from overdue totals."}
      </p>
      <div className={mobile ? "summary-grid" : "metric-grid"}>
        {rows.map(([label, value]) => (
          <div className={mobile ? "card" : "panel metric"} key={label}>
            <p>{label}</p>
            <strong>{money(value)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
