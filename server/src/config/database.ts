import mongoose from "mongoose";
import "../models/models";
export async function connect(uri: string) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
