import { User, Entry, Audit, Budget, Goal, audit } from "../models/models";
import { fault } from "../validators/common";
export async function getAdminStats(page: number) {
  const [total, active, transactions, budgets, goals, users, events] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ active: true }),
      Entry.countDocuments({ deleted: false }),
      Budget.countDocuments(),
      Goal.countDocuments(),
      User.find({}, "name email active role")
        .sort({ _id: -1 })
        .skip((page - 1) * 25)
        .limit(25),
      Audit.find({}, "actor target event createdAt")
        .sort({ createdAt: -1 })
        .limit(100),
    ]);
  return { total, active, transactions, budgets, goals, users, events };
}
export async function setAccountActive(
  owner: string,
  target: string,
  active: boolean,
) {
  if (target === owner) throw fault(400, "Cannot modify your own account");
  const result = await User.updateOne(
    { _id: target },
    { $set: { active }, $inc: { epoch: 1 } },
  );
  if (!result.matchedCount) throw fault(404, "Unknown account");
  await audit(owner, active ? "account.enabled" : "account.disabled", target);
}
