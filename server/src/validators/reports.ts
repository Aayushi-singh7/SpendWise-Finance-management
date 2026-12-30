import { z } from "zod";
export const upload = z.strictObject({ csv: z.string().min(1).max(500000) });
export const reportFormat = z.enum(["csv", "xlsx"]);
