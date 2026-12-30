import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { registration } from "./validators/auth";
import { defaults } from "./services/auth";
import { connect } from "./config/database";
import { today } from "./utils/dates";

import { User, Category, Entry, Budget, Goal, Rule } from "./models/models";
import { month } from "./services/analytics";
export async function seed(password: string) {
  const body = registration.parse({
    name: "Asha",
    email: "demo@example.org",
    password,
  });
  const encrypted = await bcrypt.hash(body.password, 12);
  await mongoose.connection.transaction(async (session) => {
    const [u] = await User.create([{ ...body, password: encrypted }], {
      session,
    });
    const owner = u.id;
    const cats = await Category.insertMany(defaults(owner), { session });
    const rows = [];
    for (let offset = -5; offset <= 0; offset++) {
      for (let i = 0; i <= 20; i++) {
        const day = i + 1,
          date = month(offset) + "-" + String(day).padStart(2, "0");
        if (date > today()) continue;
        const c = cats[i === 0 ? 7 : i % 7];
        rows.push({
          owner,
          category: c.id,
          date,
          type: c.type,
          amount:
            i === 0 ? 8200000 : (((i * 359 - offset * 29) % 2100) + 240) * 100,
          method: i ? "UPI" : "Bank Transfer",
          merchant: [
            "Corner Kitchen",
            "Metro",
            "Market",
            "Home",
            "Pharmacy",
            "Cinema",
            "Cafe",
            "Studio",
          ][i === 0 ? 7 : i % 7],
          key: "seed:" + date,
        });
      }
    }
    await Entry.insertMany(rows, { session });
    await Budget.create(
      [{ owner, category: "all", month: month(), amount: 3100000 }],
      { session },
    );
    await Goal.create(
      [
        {
          owner,
          name: "Emergency fund",
          amount: 15000000,
          saved: 5600000,
          date: month(10) + "-01",
        },
      ],
      { session },
    );
    const next = month(1) + "-01";
    await Rule.create(
      [
        {
          owner,
          category: cats[7].id,
          amount: 8200000,
          type: "income",
          method: "Bank Transfer",
          merchant: "Studio",
          description: "Salary",
          date: next,
          next,
          frequency: "monthly",
        },
      ],
      { session },
    );
  });
}
if (require.main === module) {
  if (
    !process.env.MONGO_URI ||
    !process.env.DEMO_PASSWORD ||
    process.env.NODE_ENV === "production"
  )
    throw Error("Use a development database and set DEMO_PASSWORD");
  connect(process.env.MONGO_URI)
    .then(() => seed(process.env.DEMO_PASSWORD!))
    .then(() => console.info("Fictional demo added"))
    .catch(() => {
      console.error(
        "Seed failed. Check database, password length and existing demo account.",
      );
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
