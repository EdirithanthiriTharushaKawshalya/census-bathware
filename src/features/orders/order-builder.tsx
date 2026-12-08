"use client";
import { useState } from "react";
import { QuantityControl } from "@/components/ui/quantity-control";
import { ActionForm } from "@/components/ui/action-form";
import { submitOrder } from "./actions";
import { money } from "@/features/billing/money";
import type { Customer, OrderCatalogueProduct, Profile } from "@/types/domain";
export function OrderBuilder({
  products,
  customers,
  reps,
  initialVariant,
  keyValue,
}: {
  products: OrderCatalogueProduct[];
  customers: Customer[];
  reps: Profile[];
  initialVariant?: string;
  keyValue: string;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>(
    initialVariant ? { [initialVariant]: 1 } : {},
  );
  const [search, setSearch] = useState("");
  const [review, setReview] = useState(false);
  const variants = products
    .filter((p) => p.active)
    .flatMap((p) =>
      p.variants.filter((v) => v.active).map((v) => ({ ...v, name: p.name })),
    );
  const lines = variants
    .filter((v) => quantities[v.id] > 0)
    .map((v) => ({ variant_id: v.id, quantity: quantities[v.id] }));
  const matching = variants.filter((v) =>
    `${v.name} ${v.sku} ${v.label}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const total = variants.reduce(
    (sum, v) => sum + (quantities[v.id] || 0) * v.price_minor,
    0,
  );
  return (
    <ActionForm
      lockOnSuccess
      action={submitOrder}
      className="order-builder"
      submit="Submit order"
      confirm="Submit this order to Census? Prices and eligibility will be confirmed on the server."
    >
      <input type="hidden" name="key" value={keyValue} />
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <div className="order-details panel">
        <h2>Order details</h2>
        <div className="form-grid">
          <label>
            Customer / shop
            <select
              name="customer_id"
              required
              defaultValue={customers.length === 1 ? customers[0].id : ""}
            >
              <option value="" disabled>
                Choose an approved customer
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shop_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Payment terms
            <select name="terms">
              <option value="cash">Cash</option>
              <option value="credit">
                Trade credit (approved accounts only)
              </option>
            </select>
          </label>
          {reps.length > 0 && (
            <label>
              Representative
              <select name="rep_id">
                <option value="">Use customer’s assigned representative</option>
                {reps.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.full_name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
      <div className="order-items panel">
        <h2>Choose products</h2>
        <label>
          Find a product
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products or SKUs"
          />
        </label>
        <div>
          {!matching.length && (
            <p className="empty" role="status">
              {search.trim()
                ? "No products match your search."
                : "No products are available to order."}
            </p>
          )}
          {matching.map((v) => (
            <div className="order-pick" key={v.id}>
              <div>
                <strong>
                  {v.name} / {v.label}
                </strong>
                <p>
                  {v.sku} · {money(v.price_minor)} each
                </p>
              </div>
              <QuantityControl
                item={v.sku}
                min={0}
                max={100000}
                value={quantities[v.id] || 0}
                onChange={(quantity) => {
                  setQuantities((current) => ({
                    ...current,
                    [v.id]: quantity,
                  }));
                  setReview(false);
                }}
              />
            </div>
          ))}
        </div>
      </div>
      <label>
        Order notes
        <textarea
          name="notes"
          maxLength={4000}
          placeholder="Delivery instructions or details for the office"
        />
      </label>
      <div className="review">
        <h2>Review your order</h2>
        {lines.length ? (
          variants
            .filter((v) => quantities[v.id] > 0)
            .map((v) => (
              <div className="order-summary-line" key={v.id}>
                <span>
                  {v.name} / {v.label}
                  <small>
                    {v.sku} · Qty {quantities[v.id]}
                  </small>
                </span>
                <strong>{money(quantities[v.id] * v.price_minor)}</strong>
              </div>
            ))
        ) : (
          <p>Choose at least one product to start your order.</p>
        )}
        <p className="order-total" role="status">
          <span>Estimated total</span>
          <strong>{money(total)}</strong>
        </p>
        <p>
          Census confirms current prices when you submit. Invoicing and payment
          happen separately.
        </p>
      </div>
      <label className="checkbox">
        <input
          type="checkbox"
          required
          checked={review}
          onChange={(e) => setReview(e.target.checked)}
        />
        I have reviewed the quantities, customer, and terms.
      </label>
    </ActionForm>
  );
}
