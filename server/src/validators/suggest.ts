import { z } from "zod";
export const hints = z.strictObject({
  merchant: z.string().max(80),
  description: z.string().max(300),
});
