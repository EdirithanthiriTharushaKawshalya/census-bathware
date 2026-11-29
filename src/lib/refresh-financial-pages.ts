import { revalidatePath } from "next/cache";

export function refreshFinancialPages() {
  for (const path of [
    "/workspace",
    "/workspace/billing",
    "/workspace/collections",
    "/workspace/reporting",
    "/workspace/deliveries",
    "/orders",
  ]) {
    revalidatePath(path);
  }
  revalidatePath("/orders/invoices/[id]", "page");
}
