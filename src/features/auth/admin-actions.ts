"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireSession } from "./session";
import { serverClient } from "@/lib/supabase/server";
import { mutationResult } from "@/lib/supabase/result";
import { parseMoney } from "@/features/billing/money";
import type { ActionState } from "@/types/domain";

export async function reviewAccount(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireSession("approveAccounts");
  const parsed = z
    .object({
      user_id: z.uuid(),
      status: z.enum(["approved", "rejected"]),
      reason: z.string().trim().min(5).max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      ok: false,
      message:
        "Choose a decision and provide a reason of at least five characters.",
    };
  const client = await serverClient();
  const { error } = await client.rpc("review_account", {
    p_user_id: parsed.data.user_id,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason,
  });
  if (!error) revalidatePath("/workspace/accounts");
  return mutationResult(
    error,
    `Account ${parsed.data.status}. Decision saved in audit history.`,
  );
}
export async function setCredit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireSession("manageCredit");
  const parsed = z
    .object({
      customer_id: z.uuid(),
      enabled: z.enum(["true", "false"]),
      limit: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),
      days: z.coerce.number().int().min(1).max(365),
      reason: z.string().trim().min(5).max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      ok: false,
      message: "Provide a valid limit, 1–365 days, and a reason.",
    };
  const p = parsed.data;
  const client = await serverClient();
  const { error } = await client.rpc("set_customer_credit", {
    p_customer_id: p.customer_id,
    p_enabled: p.enabled === "true",
    p_limit_minor: parseMoney(p.limit),
    p_days: p.days,
    p_reason: p.reason,
  });
  if (!error) revalidatePath("/workspace", "layout");
  return mutationResult(
    error,
    "Credit terms saved. Existing invoices keep their original terms and due dates.",
  );
}
