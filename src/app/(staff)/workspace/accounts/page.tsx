import { requireSession } from "@/features/auth/session";
import { serverClient } from "@/lib/supabase/server";
import { queryResult } from "@/lib/supabase/result";
import { PageTitle, Empty } from "@/components/ui/shared";
import { ActionForm } from "@/components/ui/action-form";
import { reviewAccount } from "@/features/auth/admin-actions";
type Request = {
  user_id: string;
  email: string;
  status: string;
  created_at: string;
  reason: string;
  profiles: { full_name: string };
};
export default async function AccountsPage() {
  await requireSession("approveAccounts");
  const client = await serverClient();
  const result = await client
    .from("account_requests")
    .select("*,profiles!account_requests_user_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(500);
  const requests = queryResult<Request[]>(result.data, result.error);
  // Read related business details through the existing administrator RLS policy.
  const { data, error } = await client
    .from("customers")
    .select("user_id,shop_name,phone,address")
    .in(
      "user_id",
      requests.map((r) => r.user_id),
    );
  const customers = queryResult<
    { user_id: string; shop_name: string; phone: string; address: string }[]
  >(data, error);
  return (
    <>
      <PageTitle eyebrow="Administrator" title="Account approvals">
        Contact each business to review its application before granting access.
        Showing the latest 500 applications.
      </PageTitle>
      <div className="record-list">
        {!requests.length && <Empty>No account applications yet.</Empty>}
        {requests.map((r) => {
          const c = customers.find((c) => c.user_id === r.user_id);
          return (
            <article className="panel" key={r.user_id}>
              <h2>{c?.shop_name || r.profiles.full_name}</h2>
              <p>
                {r.profiles.full_name} · {r.email} · {r.status}
              </p>
              <p>
                {c?.phone} · {c?.address}
              </p>
              <p>
                Applied {new Date(r.created_at).toLocaleDateString("en-GB")}
              </p>
              {r.status === "pending" ? (
                <ActionForm
                  action={reviewAccount}
                  submit="Save decision"
                  confirm="Save this account approval decision?"
                  lockOnSuccess
                >
                  <input name="user_id" type="hidden" value={r.user_id} />
                  <label>
                    Decision
                    <select name="status">
                      <option value="approved">Approve access</option>
                      <option value="rejected">Reject application</option>
                    </select>
                  </label>
                  <label>
                    Review note
                    <input
                      name="reason"
                      required
                      minLength={5}
                      maxLength={2000}
                    />
                  </label>
                </ActionForm>
              ) : (
                <p>Review note: {r.reason}</p>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
