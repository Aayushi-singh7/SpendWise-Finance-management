import { totals } from "../src/services/analytics";
test("savings", () =>
  expect(
    totals([
      { _id: { type: "income" }, amount: 100 },
      { _id: { type: "expense" }, amount: 31 },
    ]),
  ).toMatchObject({ savings: 69, rate: 69 }));
