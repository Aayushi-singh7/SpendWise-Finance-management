import { query } from "../src/services/ledger";
import { amount } from "../src/validators/ledger";
test("ownership and validation", () => {
  expect(query("a", { min: "10" }).match).toEqual({
    owner: "a",
    deleted: false,
    amount: { $gte: 10 },
  });
  expect(() => query("a", { owner: "b" })).toThrow();
  expect(() => amount.parse(1.005)).toThrow();
});
