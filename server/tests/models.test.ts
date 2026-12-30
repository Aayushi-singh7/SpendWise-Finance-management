import { Entry, Budget } from "../src/models/models";
test("unique owner constraints and whole paise", async () => {
  for (const m of [Entry, Budget])
    expect(
      m.schema
        .indexes()
        .some(([keys, options]) => keys.owner && options.unique),
    ).toBe(true);
  await expect(
    new Entry({ owner: "x", amount: 1.2 }).validate(),
  ).rejects.toThrow();
});
