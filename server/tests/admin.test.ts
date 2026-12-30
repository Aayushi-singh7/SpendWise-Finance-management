import { activation } from "../src/validators/admin";
test("no role changes", () =>
  expect(() => activation.parse({ active: true, role: "ADMIN" })).toThrow());
