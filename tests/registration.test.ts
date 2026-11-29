import assert from "node:assert/strict";
import { test } from "node:test";
import { registrationSchema } from "../src/features/auth/registration";
import { can } from "../src/features/auth/permissions";
import { roles } from "../src/types/domain";
test("registration validates business details and strips privilege metadata", () => {
  const details = {
    full_name: " New Buyer ",
    shop_name: "New Shop",
    phone: "0111234567",
    address: "123 Test Road",
    email: "Buyer@Example.com",
    password: "a-test-password",
    role: "admin",
    active: true,
  };
  const parsed = registrationSchema.parse(details);
  assert.equal(parsed.full_name, "New Buyer");
  assert.equal(parsed.email, "buyer@example.com");
  assert.equal("role" in parsed, false);
  assert.equal("active" in parsed, false);
  for (const update of [
    { password: "short" },
    { phone: "1" },
    { address: "" },
    { email: "not-an-email" },
  ]) {
    assert.equal(
      registrationSchema.safeParse({ ...details, ...update }).success,
      false,
    );
  }
});
test("only admin approves accounts; credit management stays with finance leadership", () => {
  for (const role of roles) {
    assert.equal(can(role, "approveAccounts"), role === "admin");
    assert.equal(
      can(role, "manageCredit"),
      ["admin", "management", "accounts"].includes(role),
    );
  }
});
