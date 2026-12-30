import { z } from "zod";
export const dismiss = z.strictObject({
  key: z
    .string()
    .max(80)
    .regex(/^[a-z0-9:-]+$/),
});
