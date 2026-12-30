import { Category, Entry } from "../models/models";
export function keyword(text: string) {
  const choices: Record<string, RegExp> = {
    Food: /swiggy|zomato|restaurant|cafe|grocery|pizza|lunch/i,
    Travel: /uber|ola\b|train|flight|fuel|metro/i,
    Shopping: /amazon|flipkart|myntra|clothes/i,
    Health: /hospital|doctor|pharmacy|medicine/i,
    Housing: /rent|electricity|water bill/i,
    Entertainment: /netflix|movie|spotify/i,
  };
  return Object.keys(choices).find((k) => choices[k].test(text));
}
export async function suggestCategory(
  owner: string,
  merchant: string,
  description: string,
) {
  const categories = await Category.find({
    owner,
    archived: false,
    type: "expense",
  });
  const recent = merchant.trim()
    ? await Entry.findOne({
        owner,
        merchant: merchant.trim(),
        type: "expense",
        deleted: false,
        category: { $in: categories.map((c) => c.id) },
      })
        .collation({ locale: "en", strength: 2 })
        .sort({ date: -1, _id: -1 })
    : null;
  const name = keyword(merchant + " " + description);
  return {
    category:
      recent?.category || categories.find((c) => c.name === name)?.id || null,
    reason: recent ? "Previous merchant choice" : "Keyword match",
  };
}
