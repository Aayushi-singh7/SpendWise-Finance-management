import { Goal, Entry } from "../models/models";
import { month, summary } from "./analytics";
import { budgets } from "./planning";
import { analyze } from "./insights";
export const weights = { savings: 40, consistency: 25, budgets: 20, goals: 15 };
export function score(
  rate: number | null,
  history: number[],
  limits: any[],
  goals: any[],
) {
  if (rate === null || history.length !== 3 || history.some((n) => n <= 0))
    return null;
  const mean = history.reduce((a, b) => a + b) / 3;
  const factors: Record<string, number> = {
    savings: Math.max(0, Math.min(1, rate / 20)),
    consistency: Math.max(
      0,
      1 - (Math.max(...history) - Math.min(...history)) / mean,
    ),
  };
  if (limits.length)
    factors.budgets =
      limits.filter((b) => b.remaining >= 0).length / limits.length;
  if (goals.length)
    factors.goals =
      goals.reduce((s, g) => s + g.saved / g.amount, 0) / goals.length;
  let sum = 0,
    max = 0;
  for (const [k, w] of Object.entries(weights))
    if (k in factors) {
      sum += w * factors[k];
      max += w;
    }
  return Math.round((sum * 100) / max);
}
export async function getWellness(owner: string) {
  const [period, expenses, limits, goals] = await Promise.all([
    summary(
      owner,
      month(-1) + "-01",
      new Date(Date.parse(month() + "-01") - 86400000)
        .toISOString()
        .slice(0, 10),
    ),
    Entry.find(
      {
        owner,
        deleted: false,
        type: "expense",
        date: { $gte: month(-3) + "-01", $lt: month() + "-01" },
      },
      "date amount",
    ).lean(),
    budgets(owner),
    Goal.find({ owner }),
  ]);
  return {
    weights,
    score: score(
      period.rate,
      analyze(expenses, []).series.map((x) => x.amount),
      limits.filter((x) => x.month === month(-1)),
      goals,
    ),
  };
}
