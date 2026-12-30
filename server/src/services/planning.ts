import { z } from "zod";
import { Budget, Goal, Rule, Entry } from "../models/models";
import { found, validCategory } from "./ledger";
import { month } from "./analytics";
import { fault } from "../validators/common";
import { budget, goal, rule } from "../validators/planning";
export function utilization(spent: number, limit: number) {
  const percent = Math.floor((spent / limit) * 100);
  return {
    spent,
    remaining: limit - spent,
    percent,
    alert: spent >= limit ? 100 : spent >= Math.ceil((limit * 4) / 5) ? 80 : 0,
  };
}
export async function budgets(owner: string) {
  const list = await Budget.find({ owner }).sort({ month: -1 });
  const sums = await Entry.aggregate([
    { $match: { owner, type: "expense", deleted: false } },
    {
      $group: {
        _id: {
          month: { $substrBytes: ["$date", 0, 7] },
          category: "$category",
        },
        amount: { $sum: "$amount" },
      },
    },
  ]);
  return list.map((b) => ({
    ...b.toObject(),
    ...utilization(
      sums
        .filter(
          (s) =>
            s._id.month === b.month &&
            (b.category === "all" || s._id.category === b.category),
        )
        .reduce((a, s) => a + s.amount, 0),
      b.amount,
    ),
  }));
}
export async function listGoals(owner: string) {
  const goals = await Goal.find({ owner: owner });
  const index = (s: string) =>
    Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
  return goals.map((g) => ({
    ...g.toObject(),
    percent: Math.floor((g.saved / g.amount) * 100),
    monthly: Math.ceil(
      (g.amount - g.saved) / Math.max(1, 1 + index(g.date) - index(month())),
    ),
  }));
}

export function listRules(owner: string) {
  return Rule.find({ owner });
}
const collections = { budgets: Budget, goals: Goal, rules: Rule };
export async function createPlan(
  owner: string,
  name: keyof typeof collections,
  body: z.infer<typeof budget> | z.infer<typeof goal> | z.infer<typeof rule>,
) {
  if ("category" in body && body.category !== "all")
    await validCategory(
      owner,
      body.category,
      "type" in body ? body.type : "expense",
    );
  return collections[name].create({
    ...body,
    owner,
    ...("frequency" in body && { next: body.date }),
  });
}
export async function deletePlan(
  owner: string,
  name: keyof typeof collections,
  id: string,
) {
  found(await collections[name].findOneAndDelete({ _id: id, owner }));
}
export async function updateBudget(
  owner: string,
  id: string,
  { version, ...body }: z.infer<typeof budget> & { version: number },
) {
  if (body.category !== "all")
    await validCategory(owner, body.category, "expense");
  return found(
    await Budget.findOneAndUpdate(
      { _id: id, owner, version },
      { $set: body, $inc: { version: 1 } },
      { returnDocument: "after" },
    ),
  );
}
export async function contribute(
  owner: string,
  id: string,
  amount: number,
  version: number,
) {
  const where = { _id: id, owner, version };
  const goal = found(await Goal.findOne(where));
  const saved = goal.saved + amount;
  if (saved > goal.amount)
    throw fault(400, "Contribution exceeds remaining target");
  return found(
    await Goal.findOneAndUpdate(
      where,
      { $set: { saved, done: saved === goal.amount }, $inc: { version: 1 } },
      { returnDocument: "after" },
    ),
  );
}
