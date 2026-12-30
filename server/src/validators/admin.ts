import { z } from "zod";
export const activation = z.strictObject({ active: z.boolean() });
export const paging = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
