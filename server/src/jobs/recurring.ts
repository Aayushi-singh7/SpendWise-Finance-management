import { Rule, Entry, User, audit } from "../models/models";
import { today } from "../utils/dates";
export function advance(next: string, start: string, frequency: string) {
  const d = new Date(next);
  if (frequency === "daily" || frequency === "weekly")
    d.setUTCDate(d.getUTCDate() + (frequency === "daily" ? 1 : 7));
  else {
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + (frequency === "monthly" ? 1 : 12));
    d.setUTCDate(
      Math.min(
        +start.slice(-2),
        new Date(
          Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
        ).getUTCDate(),
      ),
    );
  }
  return d.toISOString().slice(0, 10);
}
export async function runDue(until = today()) {
  for await (const r of Rule.find({ next: { $lte: until } }).cursor()) {
    if (!(await User.exists({ _id: r.owner, active: true }))) continue;
    for (let count = 0; count < 366 && r.next <= until; count++) {
      const {
        owner,
        type,
        category,
        merchant,
        description,
        method,
        amount,
        tags,
        next,
      } = r;
      const key = "rule:" + r.id + ":" + next;
      try {
        const created = await Entry.updateOne(
          { owner, key },
          {
            $setOnInsert: {
              type,
              category,
              merchant,
              description,
              method,
              amount,
              tags,
              date: next,
            },
          },
          { upsert: true },
        );
        if (created.upsertedCount)
          await audit(owner, "transaction.scheduled", r.id);
      } catch (e: any) {
        if (e.code !== 11000) throw e;
      }
      const after = advance(next, r.date, r.frequency);
      if (
        !(
          await Rule.updateOne(
            { _id: r.id, owner, next },
            { $set: { next: after } },
          )
        ).matchedCount
      )
        break;
      r.next = after;
    }
  }
}
