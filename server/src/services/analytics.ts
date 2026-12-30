import { Entry } from "../models/models";
import { today } from "../utils/dates";
import { fault } from "../validators/common";
export function month(offset = 0, now = today()) {
  const d = new Date(now);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}
export function totals(rows: any[]) {
  let income = 0,
    expense = 0;
  for (const r of rows)
    if (r._id.type === "income") income += r.amount;
    else expense += r.amount;
  if (!Number.isSafeInteger(income + expense))
    throw fault(422, "Select a shorter range");
  return {
    income,
    expense,
    savings: income - expense,
    rate: income ? Math.round(((income - expense) * 100) / income) : null,
  };
}
export async function summary(owner: string, from: string, to: string) {
  if (from > to) throw fault(400, "Invalid date range");
  const base = { owner, deleted: false };
  const [rows, months, recent, opening] = await Promise.all([
    Entry.aggregate([
      { $match: { ...base, date: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { date: "$date", category: "$category", type: "$type" },
          amount: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.date": 1 } },
    ]),
    Entry.aggregate([
      { $match: base },
      {
        $group: {
          _id: { month: { $substrBytes: ["$date", 0, 7] }, type: "$type" },
          amount: { $sum: "$amount" },
        },
      },
    ]),
    Entry.find({ ...base, date: { $gte: from, $lte: to } }, "-key -fingerprint")
      .sort({ date: -1, _id: -1 })
      .limit(5),
    Entry.aggregate([
      { $match: { ...base, date: { $lt: from } } },
      { $group: { _id: { type: "$type" }, amount: { $sum: "$amount" } } },
    ]),
  ]);
  const days: Record<string, any> = {},
    categories: Record<string, number> = {};
  for (const {
    _id: { date, type, category },
    amount,
  } of rows) {
    const day = (days[date] ??= { date, income: 0, expense: 0 });
    day[type] += amount;
    if (type === "expense")
      categories[category] = (categories[category] || 0) + amount;
  }
  let running = totals(opening).savings;
  const series = Object.values(days).map((day) => ({
    ...day,
    balance: (running += day.income - day.expense),
  }));
  const monthly = (offset: number) =>
    totals(months.filter((r) => r._id.month === month(offset)));
  return {
    ...totals(rows),
    balance: totals(months).savings,
    current: monthly(0),
    previous: monthly(-1),
    categories,
    series,
    recent,
  };
}
