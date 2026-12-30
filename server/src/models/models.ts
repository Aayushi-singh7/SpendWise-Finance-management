import mongoose, { Schema } from "mongoose";
function collection(
  name: string,
  fields: Record<string, any>,
  unique: string[][] = [],
  indices: string[][] = [],
) {
  const schema = new Schema(fields, {
    timestamps: true,
    strict: "throw",
    versionKey: false,
  });
  const keys = (list: string[]) =>
    Object.fromEntries(list.map((k) => [k, 1 as const]));
  for (const list of unique) schema.index(keys(list), { unique: true });
  for (const list of indices) schema.index(keys(list));
  return mongoose.model<any>(name, schema);
}
const base = {
  owner: { type: String, required: true },
  version: { type: Number, default: 0 },
};
const entry = {
  ...base,
  amount: {
    type: Number,
    required: true,
    validate: Number.isSafeInteger,
    min: 1,
  },
  category: String,
  type: String,
  method: String,
  merchant: String,
  description: String,
  tags: [String],
  date: String,
};
export const User = collection(
  "User",
  {
    email: String,
    name: String,
    password: { type: String, select: false },
    role: { type: String, default: "USER" },
    active: { type: Boolean, default: true },
    epoch: { type: Number, default: 0 },
    dismissed: [String],
  },
  [["email"]],
);
export const Session = collection(
  "Session",
  {
    ...base,
    epoch: Number,
    hash: { type: String, select: false },
    expires: { type: Date, expires: 0 },
    device: String,
  },
  [],
  [["owner"]],
);
export const Audit = collection(
  "Audit",
  { actor: String, event: String, target: String },
  [],
  [["createdAt"]],
);
export const Category = collection(
  "Category",
  {
    ...base,
    type: String,
    name: String,
    color: String,
    icon: String,
    archived: { type: Boolean, default: false },
  },
  [["owner", "type", "name"]],
);
export const Entry = collection(
  "Entry",
  {
    ...entry,
    key: String,
    fingerprint: String,
    deleted: { type: Boolean, default: false },
  },
  [["owner", "key"]],
  [
    ["owner", "deleted", "date"],
    ["owner", "category", "date"],
  ],
);
export const Budget = collection(
  "Budget",
  { ...base, month: String, category: String, amount: Number },
  [["owner", "month", "category"]],
);
export const Goal = collection(
  "Goal",
  {
    ...base,
    name: String,
    amount: Number,
    date: String,
    saved: { type: Number, default: 0 },
    done: { type: Boolean, default: false },
  },
  [],
  [["owner"]],
);
export const Rule = collection(
  "Rule",
  { ...entry, frequency: String, next: String },
  [],
  [["owner"], ["next"]],
);
export const audit = (actor: string, event: string, target?: string) =>
  Audit.create({ actor, event, target });
