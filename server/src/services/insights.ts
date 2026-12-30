import { Entry, User } from "../models/models";
import { month } from "./analytics";
export function analyze(rows: any[], hidden: string[]) {
  const periods = [-3, -2, -1].map((i) => month(i));
  const current = rows.filter((x) => x.date.startsWith(month()));
  const history = rows.filter((x) => periods.includes(x.date.slice(0, 7)));
  const sum = (list: any[]) => list.reduce((s, x) => s + x.amount, 0);
  const series = periods.map((date) => ({
    date,
    amount: sum(history.filter((x) => x.date.startsWith(date))),
  }));
  const enough = series.every((v) => v.amount > 0);
  const forecast = enough ? Math.round(sum(history) / 3) : null;
  const alerts: {
    key: string;
    reason: string;
    category: string;
    amount: number;
  }[] = [];
  const add = (key: string, reason: string, x: any) => {
    if (!hidden.includes(key))
      alerts.push({ key, reason, category: x.category, amount: x.amount });
  };
  if (history.length >= 6) {
    const sorted = history.map((x) => x.amount).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const seen = new Set(),
      cats = new Set(current.map((x) => x.category));
    for (const x of current) {
      const key = JSON.stringify([
        x.date,
        x.category,
        x.amount,
        x.method,
        x.merchant,
      ]);
      if (seen.has(key))
        add(
          "duplicate:" + x._id,
          x.date + " · Same amount, day, method, merchant and category",
          x,
        );
      seen.add(key);
      if (x.amount > median * 3)
        add(
          "large:" + x._id,
          x.date + " · Over 3× the prior three months’ median expense",
          x,
        );
    }
    for (const category of cats) {
      const past = history.filter((x) => x.category === category);
      const amount = sum(current.filter((x) => x.category === category));
      if (
        enough &&
        periods.every((p) => past.some((x) => x.date.startsWith(p))) &&
        amount * 3 > sum(past) * 2
      )
        add(
          "jump:" + month() + ":" + category,
          "Over twice the three-month category average",
          { amount, category },
        );
    }
  }
  return { series, forecast, alerts, eligible: history.length >= 6 };
}
export async function dismissAlert(owner: string, key: string) {
  await User.updateOne({ _id: owner }, { $addToSet: { dismissed: key } });
}
export async function listInsights(owner: string, dismissed: string[]) {
  const rows = await Entry.find(
    {
      owner: owner,
      deleted: false,
      type: "expense",
      date: { $gte: month(-3) + "-01", $lt: month(1) + "-01" },
    },
    "date category amount merchant method",
  ).lean();

  return analyze(rows, dismissed);
}
