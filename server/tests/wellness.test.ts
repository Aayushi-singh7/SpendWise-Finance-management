import { score } from "../src/services/wellness";
test("wellness needs history", () => {
  expect(score(20, [], [], [])).toBeNull();
  expect(score(20, [10, 10, 10], [], [])).toBe(100);
});
