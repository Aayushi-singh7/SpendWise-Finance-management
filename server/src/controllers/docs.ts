import { z } from "zod";
import { Router } from "express";
import swagger from "swagger-ui-express";
import { change, credentials, registration } from "../validators/auth";
import {
  entry,
  category,
  bulk,
  range,
  filters,
  version,
} from "../validators/ledger";
import { goal, budget, rule, contribution } from "../validators/planning";
import { activation, paging } from "../validators/admin";
import { hints } from "../validators/suggest";
import { dismiss } from "../validators/insights";
import { upload } from "../validators/reports";
const paths: Record<string, any> = {};
const json = (schema: any) => ({ "application/json": { schema } });
const schema = (value: z.ZodType) => {
  const result = z.toJSONSchema(value, { io: "input", unrepresentable: "any" });
  delete result.$schema;
  return result;
};
const num = z.number(),
  str = z.string(),
  bool = z.boolean(),
  ok = z.object({ ok: bool });
const record = z.object({ _id: str, version: num });
const transaction = entry.extend(record.shape);
const amountSummary = z.object({
  income: num,
  expense: num,
  savings: num,
  rate: num.nullable(),
});
const user = z.object({
  id: str,
  email: str,
  name: str,
  role: z.enum(["USER", "ADMIN"]),
  sid: str,
});
const token = z.object({ token: str, user });
const sample = {
  date: "2026-05-12",
  amount: 12345,
  category: "100000000000000000000001",
  type: "expense",
  method: "UPI",
  merchant: "Cafe",
};
function route(
  method: string,
  path: string,
  title: string,
  out: z.ZodType,
  input?: z.ZodType,
  status = 200,
  example?: unknown,
) {
  const params: any[] = [];
  for (const match of path.matchAll(/{(\w+)}/g))
    params.push({
      in: "path",
      name: match[1],
      required: true,
      schema:
        match[1] === "format"
          ? { type: "string", enum: ["csv", "xlsx"] }
          : { type: "string", pattern: "^[a-f0-9]{24}$" },
    });
  if (method !== "get")
    params.push({
      in: "header",
      name: "X-SpendWise",
      required: true,
      schema: { type: "string", enum: ["1"] },
    });
  if (path === "/transactions" && method === "post")
    params.push({
      in: "header",
      name: "Idempotency-Key",
      required: true,
      schema: { type: "string", minLength: 8, maxLength: 100 },
    });
  if (input && method === "get")
    for (const [name, s] of Object.entries(schema(input).properties || {}))
      params.push({ in: "query", name, schema: s });
  const content = path.includes("/export")
    ? Object.fromEntries(
        [
          "text/csv",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ].map((k) => [k, { schema: { type: "string", format: "binary" } }]),
      )
    : json(schema(out));
  const responses: any = { [status]: { description: title, content } };
  if (status === 201 && path === "/transactions")
    responses[200] = { description: "Idempotent replay", content };
  for (const code of [400, 401, 403, 404, 409, 413, 422, 429, 500, 503])
    responses[code] = {
      description: code === 503 ? "Unavailable" : "Request failed",
      content: json(schema(code === 503 ? ok : z.object({ error: str }))),
    };
  const ops = (paths[path] ??= {});
  ops[method] = {
    summary: title,
    tags: [path.split("/")[1]],
    parameters: params,
    responses,
    security: ["/health", "/ready", "/auth/login", "/auth/register"].includes(
      path,
    )
      ? []
      : path === "/auth/refresh"
        ? [{ refresh: [] }]
        : [{ bearer: [] }],
    ...(input &&
      method !== "get" && {
        requestBody: {
          required: true,
          content: { "application/json": { schema: schema(input), example } },
        },
      }),
  };
}
route("get", "/health", "Process status", ok);
route("get", "/ready", "Database status", ok);
route("post", "/auth/register", "Register user", ok, registration, 201);
route("post", "/auth/login", "Start session", token, credentials);
route("post", "/auth/refresh", "Rotate cookie", token);
route("post", "/auth/logout", "End session", ok);
route(
  "post",
  "/auth/password",
  "Change password and end all sessions",
  ok,
  change,
);
route(
  "get",
  "/auth/sessions",
  "List devices",
  z.array(
    z.object({
      _id: str,
      device: str.optional(),
      createdAt: str,
      expires: str,
    }),
  ),
);
route("delete", "/auth/sessions/{id}", "Revoke session", ok);
route(
  "get",
  "/transactions",
  "Filter ledger",
  z.object({ items: transaction.array(), page: num, size: num, total: num }),
  filters,
);
route(
  "post",
  "/transactions",
  "Create transaction",
  transaction,
  entry,
  201,
  sample,
);
route(
  "put",
  "/transactions/{id}",
  "Replace transaction",
  transaction,
  entry.extend({ version }),
  200,
  { ...sample, version: 0 },
);
for (const p of ["/transactions", "/transactions/{id}"])
  route(
    "delete",
    p,
    "Soft delete",
    z.object({ count: num }),
    p.includes("{") ? undefined : bulk,
  );
for (const [p, v, extras] of [
  ["categories", category, {}],
  ["goals", goal, { done: bool, saved: num, monthly: num, percent: num }],
  ["budgets", budget, { percent: num, alert: num, spent: num, remaining: num }],
  ["rules", rule, { next: str }],
] as const) {
  const result = v.extend(record.shape);
  route("get", "/" + p, "List " + p, result.extend(extras).array());
  route("post", "/" + p, "Create in " + p, result, v, 201);
  if (p === "categories" || p === "budgets")
    route(
      "put",
      "/" + p + "/{id}",
      "Update " + p,
      result,
      v.extend({ version }),
    );
  if (p !== "categories")
    route("delete", "/" + p + "/{id}", "Delete from " + p, ok);
}
route(
  "post",
  "/goals/{id}",
  "Contribute",
  goal.extend({ saved: num, done: bool }),
  contribution,
  200,
  { amount: 5000, version: 0 },
);
route(
  "get",
  "/dashboard",
  "Period summary",
  amountSummary.extend({
    balance: num,
    current: amountSummary,
    previous: amountSummary,
    categories: z.record(str, num),
    series: z.array(
      z.object({ date: str, balance: num, income: num, expense: num }),
    ),
    recent: transaction.array(),
  }),
  range,
);
route(
  "post",
  "/suggest",
  "Suggest category",
  z.object({ category: str.nullable(), reason: str }),
  hints,
);
route(
  "get",
  "/insights",
  "Forecast and alerts",
  z.object({
    eligible: bool,
    series: z.array(z.object({ date: str, amount: num })),
    forecast: num.nullable(),
    alerts: z.array(
      z.object({ key: str, category: str, reason: str, amount: num }),
    ),
  }),
);
route("post", "/dismiss", "Dismiss alert", ok, dismiss);
route(
  "get",
  "/wellness",
  "Informational score",
  z.object({ score: num.nullable(), weights: z.record(str, num) }),
);
route(
  "post",
  "/import",
  "Atomic CSV import",
  z.object({ count: num }),
  upload,
  201,
);
route(
  "get",
  "/export/{format}",
  "Download filtered report (pagination ignored)",
  str,
  filters,
);
route(
  "get",
  "/admin",
  "ADMIN · Usage and audit",
  z.object({
    total: num,
    active: num,
    transactions: num,
    budgets: num,
    goals: num,
    users: z.array(
      z.object({ _id: str, name: str, email: str, role: str, active: bool }),
    ),
    events: z.array(
      z.object({
        event: str,
        actor: str,
        target: str.optional(),
        createdAt: str,
      }),
    ),
  }),
  paging,
);
route("put", "/admin/{id}", "ADMIN · Change account status", ok, activation);
export const spec = {
  openapi: "3.1.0",
  info: {
    title: "SpendWise",
    version: "1.0.0",
    description:
      "Amounts are integer paise. Dates use UTC. Write requests require X-SpendWise set to 1.",
  },
  paths,
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      refresh: { type: "apiKey", in: "cookie", name: "refresh" },
    },
  },
};
export const docs = Router();
docs.get("/openapi.json", (_req, res) => {
  res.json(spec);
});
docs.use(
  "/docs",
  swagger.serve,
  swagger.setup(spec, { swaggerOptions: { validatorUrl: null } }),
);
