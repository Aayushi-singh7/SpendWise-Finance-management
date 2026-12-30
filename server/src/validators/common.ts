import { z } from "zod";
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export { fault } from "../utils/errors";
