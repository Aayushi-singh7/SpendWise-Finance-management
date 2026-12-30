import { Router } from "express";
import { id } from "../validators/common";
import { version } from "../validators/ledger";
import { budget, goal, rule, contribution } from "../validators/planning";
export function createPlanningRouter(
  service: Pick<
    typeof import("../services/planning"),
    | "budgets"
    | "listGoals"
    | "listRules"
    | "createPlan"
    | "deletePlan"
    | "updateBudget"
    | "contribute"
  >,
) {
  const planning = Router();
  planning.get("/budgets", async (_req, res) => {
    res.json(await service.budgets(res.locals.owner));
  });
  planning.get("/goals", async (_req, res) => {
    res.json(await service.listGoals(res.locals.owner));
  });
  planning.get("/rules", async (_req, res) => {
    res.json(await service.listRules(res.locals.owner));
  });
  for (const [name, schema] of [
    ["budgets", budget],
    ["goals", goal],
    ["rules", rule],
  ] as const) {
    planning.post("/" + name, async (req, res) => {
      res
        .status(201)
        .json(
          await service.createPlan(
            res.locals.owner,
            name,
            schema.parse(req.body),
          ),
        );
    });
    planning.delete("/" + name + "/:id", async (req, res) => {
      await service.deletePlan(res.locals.owner, name, id.parse(req.params.id));
      res.json({ ok: true });
    });
  }
  planning.put("/budgets/:id", async (req, res) => {
    res.json(
      await service.updateBudget(
        res.locals.owner,
        id.parse(req.params.id),
        budget.extend({ version }).parse(req.body),
      ),
    );
  });
  planning.post("/goals/:id", async (req, res) => {
    const { amount, version } = contribution.parse(req.body);
    res.json(
      await service.contribute(
        res.locals.owner,
        id.parse(req.params.id),
        amount,
        version,
      ),
    );
  });
  return planning;
}
