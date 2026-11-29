import { requireSession } from "@/features/auth/session";
import { serverClient } from "@/lib/supabase/server";
import { queryResult } from "@/lib/supabase/result";
import { PageTitle, Empty } from "@/components/ui/shared";
import { ActionForm } from "@/components/ui/action-form";
import { setCredit } from "@/features/auth/admin-actions";
import { money } from "@/features/billing/money";
export default async function CreditPage() {
  await requireSession("manageCredit");
  const client = await serverClient();
  const { data, error } = await client
    .from("customers")
    .select("id,shop_name,credit_enabled,credit_limit_minor,credit_days")
    .eq("approved", true)
    .order("shop_name")
    .limit(500);
  const customers = queryResult<
    {
      id: string;
      shop_name: string;
      credit_enabled: boolean;
      credit_limit_minor: number;
      credit_days: number;
    }[]
  >(data, error);
  return (
    <>
      <PageTitle eyebrow="Accounts" title="Customer trade credit">
        Approve a credit limit and repayment period. Invoices reserve credit
        against all unpaid issued invoices; pending cheques do not free credit.
        Customers settle offline with the office. Showing up to 500 approved
        customers.
      </PageTitle>
      <div className="record-list">
        {!customers.length && <Empty>No approved customers.</Empty>}
        {customers.map((c) => (
          <article className="panel" key={c.id}>
            <h2>{c.shop_name}</h2>
            <p>
              {c.credit_enabled ? "Credit approved" : "Cash only"} · Limit{" "}
              {money(c.credit_limit_minor)} · {c.credit_days} days
            </p>
            <ActionForm action={setCredit} submit="Save credit terms">
              <input name="customer_id" type="hidden" value={c.id} />
              <label>
                Credit access
                <select name="enabled" defaultValue={String(c.credit_enabled)}>
                  <option value="false">Cash only</option>
                  <option value="true">Approve trade credit</option>
                </select>
              </label>
              <label>
                Credit limit (LKR)
                <input
                  name="limit"
                  inputMode="decimal"
                  defaultValue={(c.credit_limit_minor / 100).toFixed(2)}
                  required
                  pattern="[0-9]+(\.[0-9]{1,2})?"
                />
              </label>
              <label>
                Payment due within (days)
                <input
                  name="days"
                  type="number"
                  min={1}
                  max={365}
                  defaultValue={c.credit_days}
                  required
                />
              </label>
              <label>
                Reason
                <input name="reason" minLength={5} maxLength={2000} required />
              </label>
            </ActionForm>
          </article>
        ))}
      </div>
    </>
  );
}
