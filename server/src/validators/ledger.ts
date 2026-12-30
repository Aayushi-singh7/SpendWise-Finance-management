import { z } from "zod";
import { id } from "../validators/common";
export const amount = z.int().positive().max(100000000000);
export const name = z.string().trim().min(1).max(60);
export const type = z.enum(["expense", "income"]);
export const date = z.iso.date().min(10).regex(/^20/);
export const category = z.strictObject({
  name,
  type,
  icon: z.string().trim().min(1).max(12),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  archived: z.boolean().default(false),
});
export const entry = z.strictObject({
  amount,
  type,
  date,
  method: z.enum(["Cash", "UPI", "Debit Card", "Credit Card", "Bank Transfer"]),
  category: id,
  description: z.string().trim().max(300).default(""),
  merchant: z.string().trim().max(80).default(""),
  tags: z.array(name).max(12).default([]),
});
export const version = z.int().nonnegative();
export const bulk = z.strictObject({ ids: z.array(id).min(1).max(100) });
export const range = z.strictObject({
  from: date.optional(),
  to: date.optional(),
});
export const filters = range.extend({
  q: name.optional(),
  category: id.optional(),
  type: type.optional(),
  min: z.coerce.number().int().nonnegative().optional(),
  max: z.coerce.number().int().nonnegative().optional(),
  sort: z.enum(["date", "-date", "amount", "-amount"]).default("-date"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
});
export const idempotencyKey = z.string().min(8).max(100);
