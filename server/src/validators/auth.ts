import { z } from "zod";
const password = z
  .string()
  .min(10)
  .max(72)
  .refine((s) => Buffer.byteLength(s) <= 72, "Maximum 72 bytes");
export const credentials = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password,
});
export const registration = credentials.extend({
  name: z.string().trim().min(1).max(60),
});
export const change = z.strictObject({ current: password, password });
