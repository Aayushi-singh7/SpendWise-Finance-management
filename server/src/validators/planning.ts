import { z } from "zod";
import { id } from "../validators/common";
import { amount, date, entry, name, version } from "../validators/ledger";
export const budget = z.strictObject({
  month: z.string().regex(/^20\d\d-(0[1-9]|1[012])$/),
  amount,
  category: z.union([id, z.literal("all")]),
});
export const goal = z.strictObject({ name, amount, date });
export const rule = entry.extend({
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
});
export const contribution = z.strictObject({ amount, version });
