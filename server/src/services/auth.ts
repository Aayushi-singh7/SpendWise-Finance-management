import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { User, Session, Category, audit } from "../models/models";
import { fault } from "../validators/common";
import { registration, credentials, change } from "../validators/auth";

const secret = () => process.env.JWT_SECRET!;
const denied = () => fault(401, "Sign in again");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

const duration = 30 * 86400000;
const refresh = () => randomBytes(32).toString("hex");

function verify(token: string, audience: string) {
  try {
    return jwt.verify(token, secret(), {
      algorithms: ["HS256"],
      audience,
    }) as jwt.JwtPayload;
  } catch {
    throw denied();
  }
}
async function lookup(sid: string) {
  const s = await Session.findOne({
    _id: sid,
    expires: { $gt: new Date() },
  }).select("+hash");
  if (!s) throw denied();
  const u = await User.findOne({ _id: s.owner, active: true, epoch: s.epoch });
  if (!u) throw denied();
  return { s, u };
}

export const defaults = (owner: string) =>
  [
    "Food",
    "Travel",
    "Shopping",
    "Housing",
    "Health",
    "Entertainment",
    "Other",
    "Salary",
    "Freelance",
  ].map((name, i) => ({
    owner,
    name,
    type: i < 7 ? "expense" : "income",
    icon: ["🍜", "🚆", "🛍️", "🏠", "💊", "🎬", "📦", "💼", "💻"][i],
    color: [
      "#059669",
      "#6366f1",
      "#f59e0b",
      "#0ea5e9",
      "#e45a79",
      "#8b5cf6",
      "#64748b",
      "#14b8a6",
      "#0284c7",
    ][i],
  }));

export const refreshDuration = duration;
function issue(user: any, sid: string, value: string) {
  const { name, email, role } = user;
  return {
    refreshToken: jwt.sign({ sid, value }, secret(), {
      expiresIn: "30d",
      audience: "refresh",
    }),
    body: {
      token: jwt.sign({ sid }, secret(), {
        expiresIn: "10m",
        audience: "access",
      }),
      user: { name, email, role, id: user.id, sid },
    },
  };
}
export async function authenticate(token: string) {
  const { sid } = verify(token, "access");
  const { u } = await lookup(sid);
  return { owner: u.id, user: u, sid };
}
export async function register(b: z.infer<typeof registration>) {
  const encrypted = await bcrypt.hash(b.password, 12);
  await mongoose.connection.transaction(async (session) => {
    const [user] = await User.create([{ ...b, password: encrypted }], {
      session,
    });
    await Category.insertMany(defaults(user.id), { session });
  });
}
export async function login(b: z.infer<typeof credentials>, device?: string) {
  const u = await User.findOne({ email: b.email }).select("+password");
  if (!u?.active || !(await bcrypt.compare(b.password, u.password))) {
    await audit(u?.id || "unknown", "login.failed");
    throw fault(401, "Invalid email or password");
  }
  const value = refresh();
  const s = await Session.create({
    owner: u.id,
    epoch: u.epoch,
    device: device?.slice(0, 120),
    expires: Date.now() + duration,
    hash: hash(value),
  });
  await audit(u.id, "login");

  return issue(u, s.id, value);
}
export async function renew(token: string) {
  const { sid, value } = verify(token, "refresh");
  const { u } = await lookup(sid);
  const next = refresh();
  const result = await Session.updateOne(
    { _id: sid, hash: hash(value) },
    { $set: { hash: hash(next), expires: new Date(Date.now() + duration) } },
  );
  if (!result.matchedCount) {
    await Session.deleteOne({ _id: sid });
    await audit(u.id, "session.reuse");
    throw denied();
  }

  return issue(u, sid, next);
}
export async function logout(owner: string, sid: string) {
  await Session.deleteOne({ _id: sid, owner });
  await audit(owner, "session.logout");
}
export function listSessions(owner: string, epoch: number) {
  return Session.find(
    { owner, epoch, expires: { $gt: new Date() } },
    "device createdAt expires",
  );
}
export async function revokeSession(owner: string, id: string) {
  await Session.deleteOne({ _id: id, owner });
  await audit(owner, "session.revoked");
}
export async function changePassword(owner: string, b: z.infer<typeof change>) {
  const u = await User.findById(owner).select("+password");
  if (!u || !(await bcrypt.compare(b.current, u.password)))
    throw fault(400, "Incorrect current password");
  const update = await User.updateOne(
    { _id: u.id, epoch: u.epoch },
    {
      $set: { password: await bcrypt.hash(b.password, 12) },
      $inc: { epoch: 1 },
    },
  );
  if (!update.modifiedCount) throw denied();
  await audit(u.id, "password.changed");
}
