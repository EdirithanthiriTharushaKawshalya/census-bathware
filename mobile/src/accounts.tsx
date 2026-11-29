import {
  registrationMessage,
  registrationSchema,
} from "@/features/auth/registration";
import { money, parseMoney } from "@/features/billing/money";
import { database, check, rpc } from "./client";
import { Data } from "./data";
import { ActionForm, Field, Empty, value } from "./ui";

export function Register() {
  return (
    <section className="card">
      <h2>Create a trade account</h2>
      <p>A Census administrator will contact you to review your application.</p>
      <ActionForm
        label="Request account"
        success={registrationMessage}
        submit={async (form) => {
          const parsed = registrationSchema.safeParse(Object.fromEntries(form));
          if (!parsed.success)
            throw new Error(
              "Complete your business details and use a password of at least 12 characters.",
            );
          const { email, password, ...details } = parsed.data;
          const { error } = await database().auth.signUp({
            email,
            password,
            options: { data: { ...details, registration: "customer" } },
          });
          if (error)
            throw new Error(
              "Unable to register. Try again later or contact the office if you already have an account.",
            );
          await database().auth.signOut({ scope: "local" });
        }}
      >
        <Field label="Full name">
          <input
            name="full_name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={150}
          />
        </Field>
        <Field label="Business / shop name">
          <input
            name="shop_name"
            autoComplete="organization"
            required
            minLength={2}
            maxLength={200}
          />
        </Field>
        <Field label="Phone">
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            minLength={5}
            maxLength={40}
          />
        </Field>
        <Field label="Business address">
          <textarea
            name="address"
            autoComplete="street-address"
            required
            minLength={5}
            maxLength={1000}
          />
        </Field>
        <Field label="Email">
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </Field>
        <Field label="Password (12 or more characters)">
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
        </Field>
      </ActionForm>
    </section>
  );
}
type Request = {
  user_id: string;
  email: string;
  status: string;
  reason: string;
  profiles: { full_name: string };
};
type CreditCustomer = {
  id: string;
  user_id: string | null;
  shop_name: string;
  phone: string;
  address: string;
  credit_enabled: boolean;
  credit_limit_minor: number;
  credit_days: number;
};
export function Accounts({
  credit,
  refresh,
}: {
  credit: boolean;
  refresh: () => void;
}) {
  return (
    <section>
      <h1>{credit ? "Customer trade credit" : "Account approvals"}</h1>
      <p>
        {credit
          ? "Approve credit before issuing credit invoices. Limits count all unpaid invoices; pending cheques do not release credit. Customers pay the office offline."
          : "Contact each business to review its application before granting access. Showing the latest 500 applications."}
      </p>
      <Data
        load={async () => ({
          customers: check(
            await database()
              .from("customers")
              .select("*")
              .eq("approved", credit)
              .order("shop_name")
              .limit(500),
          ) as CreditCustomer[],
          requests: credit
            ? []
            : (check(
                await database()
                  .from("account_requests")
                  .select("*,profiles!account_requests_user_id_fkey(full_name)")
                  .order("created_at", { ascending: false })
                  .limit(500),
              ) as Request[]),
        })}
      >
        {({ customers, requests }) =>
          credit ? (
            <>
              {!customers.length && <Empty>No customers.</Empty>}
              {customers.map((c) => (
                <article className="card" key={c.id}>
                  <h2>{c.shop_name}</h2>
                  <p>
                    Limit {money(c.credit_limit_minor)} · {c.credit_days} days
                  </p>
                  <ActionForm
                    label="Save credit terms"
                    onSuccess={refresh}
                    submit={async (form) => {
                      await rpc("set_customer_credit", {
                        p_customer_id: c.id,
                        p_enabled: form.get("enabled") === "true",
                        p_limit_minor: parseMoney(value(form, "limit")),
                        p_days: Number(form.get("days")),
                        p_reason: value(form, "reason", 2000),
                      });
                    }}
                  >
                    <Field label="Credit access">
                      <select
                        name="enabled"
                        defaultValue={String(c.credit_enabled)}
                      >
                        <option value="false">Cash only</option>
                        <option value="true">Approve trade credit</option>
                      </select>
                    </Field>
                    <Field label="Limit (LKR)">
                      <input
                        name="limit"
                        inputMode="decimal"
                        required
                        defaultValue={(c.credit_limit_minor / 100).toFixed(2)}
                        pattern="[0-9]+(\.[0-9]{1,2})?"
                      />
                    </Field>
                    <Field label="Payment due within (days)">
                      <input
                        name="days"
                        type="number"
                        min={1}
                        max={365}
                        required
                        defaultValue={c.credit_days}
                      />
                    </Field>
                    <Field label="Reason">
                      <input
                        name="reason"
                        minLength={5}
                        maxLength={2000}
                        required
                      />
                    </Field>
                  </ActionForm>
                </article>
              ))}
            </>
          ) : (
            <>
              {!requests.length && <Empty>No applications.</Empty>}
              {requests.map((r) => {
                const c = customers.find((c) => c.user_id === r.user_id);
                return (
                  <article className="card" key={r.user_id}>
                    <h2>{c?.shop_name || r.profiles.full_name}</h2>
                    <p>
                      {r.profiles.full_name} · {r.email} · {r.status}
                    </p>
                    <p>
                      {c?.phone} · {c?.address}
                    </p>
                    {r.status === "pending" ? (
                      <ActionForm
                        label="Save decision"
                        onSuccess={refresh}
                        submit={async (form) => {
                          await rpc("review_account", {
                            p_user_id: r.user_id,
                            p_status: value(form, "status"),
                            p_reason: value(form, "reason", 2000),
                          });
                        }}
                      >
                        <Field label="Decision">
                          <select name="status">
                            <option value="approved">Approve access</option>
                            <option value="rejected">Reject application</option>
                          </select>
                        </Field>
                        <Field label="Review note">
                          <input
                            name="reason"
                            minLength={5}
                            maxLength={2000}
                            required
                          />
                        </Field>
                      </ActionForm>
                    ) : (
                      <p>{r.reason}</p>
                    )}
                  </article>
                );
              })}
            </>
          )
        }
      </Data>
    </section>
  );
}
