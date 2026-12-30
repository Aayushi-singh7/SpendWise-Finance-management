import { advance } from "../src/jobs/recurring";
import { utilization } from "../src/services/planning";
test("clamps and restores month end", () => {
  expect(advance("2024-01-31", "2024-01-31", "monthly")).toBe("2024-02-29");
  expect(advance("2024-02-29", "2024-01-31", "monthly")).toBe("2024-03-31");
});
test("thresholds", () =>
  expect([79, 80, 100].map((x) => utilization(x, 100).alert)).toEqual([
    0, 80, 100,
  ]));
