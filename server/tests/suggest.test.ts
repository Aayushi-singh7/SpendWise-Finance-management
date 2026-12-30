import { keyword } from "../src/services/suggest";
test("merchant rules", () => expect(keyword("SWIGGY")).toBe("Food"));
