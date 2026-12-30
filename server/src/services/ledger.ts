import { createHash } from "node:crypto";
import { Entry, Category, audit } from "../models/models";
import { fault } from "../validators/common";
import { entry, category, filters } from "../validators/ledger";
import { z } from "zod";
export function query(owner: string, input: unknown) {
  const { q, category, type, min, max, from, to, sort, page, size } =
    filters.parse(input);
  if (from && to && from > to) throw fault(400, "Invalid range");
  const match: Record<string, any> = { owner, deleted: false };
  if (category) match.category = category;
  if (type) match.type = type;
  if (from || to)
    match.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  if (min !== undefined || max !== undefined)
    match.amount = {
      ...(min !== undefined && { $gte: min }),
      ...(max !== undefined && { $lte: max }),
    };
  if (q) {
    const regex = new RegExp(q.replace(/[^a-z0-9 ]/gi, "\\$&"), "i");
    match.$or = ["description", "merchant", "tags"].map((k) => ({
      [k]: regex,
    }));
  }
  return {
    match,
    order: {
      [sort.replace("-", "")]: sort.startsWith("-") ? -1 : 1,
      _id: -1,
    } as Record<string, 1 | -1>,
    page,
    size,
  };
}
export async function validCategory(
  owner: string,
  category: string,
  type: string,
  existing?: string,
) {
  if (
    !(await Category.exists({
      _id: category,
      owner,
      type,
      ...(category === existing ? {} : { archived: false }),
    }))
  )
    throw fault(400, "Select an active category");
}
export function found<T>(item: T): NonNullable<T> {
  if (!item)
    throw fault(409, "Missing or changed record. Reload and try again");
  return item;
}
export function listCategories(owner: string) {
  return Category.find({ owner }).sort({ name: 1 });
}
export function createCategory(owner: string, body: z.infer<typeof category>) {
  return Category.create({ ...body, owner });
}
export async function updateCategory(
  owner: string,
  id: string,
  { version, ...body }: z.infer<typeof category> & { version: number },
) {
  return found(
    await Category.findOneAndUpdate(
      { _id: id, owner, version, type: body.type },
      { $set: body, $inc: { version: 1 } },
      { returnDocument: "after" },
    ),
  );
}
export async function listEntries(owner: string, filters: unknown) {
  const { match, order, page, size } = query(owner, filters);
  const [items, total] = await Promise.all([
    Entry.find(match, "-key -fingerprint")
      .sort(order)
      .skip((page - 1) * size)
      .limit(size)
      .lean(),
    Entry.countDocuments(match),
  ]);

  return { items, total, page, size };
}
export async function createEntry(
  owner: string,
  b: z.infer<typeof entry>,
  idempotencyKey: string,
) {
  const key = "manual:" + idempotencyKey;
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(b))
    .digest("hex");
  await validCategory(owner, b.category, b.type);
  let inserted = false;
  try {
    const result = await Entry.updateOne(
      { owner, key },
      {
        $setOnInsert: {
          ...b,
          fingerprint,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true, timestamps: false },
    );
    inserted = !!result.upsertedCount;
  } catch (e: any) {
    if (e.code !== 11000) throw e;
  }
  const item = found(await Entry.findOne({ owner, key, deleted: false }));
  if (item.fingerprint !== fingerprint) throw fault(409, "Key already used");
  if (inserted) await audit(owner, "transaction.created", item.id);

  return { inserted, item };
}
export async function updateEntry(
  owner: string,
  id: string,
  { version: v, ...body }: z.infer<typeof entry> & { version: number },
) {
  const where = {
    owner,
    _id: id,
    deleted: false,
    version: v,
  };
  await validCategory(
    owner,
    body.category,
    body.type,
    found(await Entry.findOne(where)).category,
  );
  const item = found(
    await Entry.findOneAndUpdate(
      where,
      { $set: body, $inc: { version: 1 } },
      { returnDocument: "after" },
    ),
  );
  await audit(owner, "transaction.updated", item.id);

  return item;
}
export async function deleteEntries(owner: string, ids: string[]) {
  const result = await Entry.updateMany(
    { owner, _id: { $in: ids }, deleted: false },
    { $set: { deleted: true }, $inc: { version: 1 } },
  );
  if (!result.modifiedCount) throw fault(404, "No records found");
  await audit(owner, "transaction.deleted", String(result.modifiedCount));

  return { count: result.modifiedCount };
}
