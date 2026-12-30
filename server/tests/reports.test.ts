import { safe, csvRows } from "../src/services/reports";
test("formula and validation", () => {
  expect(safe(" =SUM(A1)")).toBe("' =SUM(A1)");
  expect(() => csvRows("a,b", [])).toThrow();
});
