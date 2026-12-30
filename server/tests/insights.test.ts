import { analyze } from "../src/services/insights";
import { month } from "../src/services/analytics";
test("forecast requires history", () => {
  expect(analyze([], []).forecast).toBeNull();
  const rows = [-3, -3, -2, -2, -1, -1, 0, 0].map((m, i) => ({
    _id: i,
    date: month(m) + "-02",
    amount: m ? 100 : 400,
    category: "food",
  }));
  expect(analyze(rows, []).forecast).toBe(200);
  expect(analyze(rows, []).alerts).toHaveLength(4);
});
