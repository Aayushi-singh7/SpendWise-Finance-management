import { z } from "zod";
import { parse } from "csv-parse/sync";
import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import mongoose from "mongoose";
import { Entry, Category, Audit } from "../models/models";
import { entry } from "../validators/ledger";
import { query } from "./ledger";
import { fault } from "../validators/common";
const headers = [
  "date",
  "type",
  "amount",
  "category",
  "method",
  "merchant",
  "description",
  "tags",
];
export function safe(value: string) {
  return /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/u.test(value)
    ? "'" + value
    : value;
}
export function csvRows(input: string, cats: any[]) {
  let records: string[][];
  try {
    records = parse(input, {
      bom: true,
      skip_empty_lines: true,
      max_record_size: 4096,
    });
  } catch {
    throw fault(400, "Malformed CSV");
  }
  if (
    records.shift()?.join(",") !== headers.join(",") ||
    !records.length ||
    records.length > 500
  )
    throw fault(400, "Expected " + headers.join(",") + " and 1â€“500 rows");
  return records.map(
    ([date, type, value, name, method, merchant, description, tags], i) => {
      const [a, b = ""] = value.split(".");
      const amount = /^\d+(\.\d{1,2})?$/.test(value)
        ? Number(a + b.padEnd(2, "0"))
        : 0;
      const category = cats.find(
        (c) => c.name === name && c.type === type && !c.archived,
      )?.id;
      const parsed = entry.safeParse({
        date,
        type,
        amount,
        category,
        method,
        merchant,
        description,
        tags: tags ? tags.split("|") : [],
      });
      if (!parsed.success)
        throw fault(
          400,
          "Row " + (i + 2) + ": check " + parsed.error.issues[0].path.join("."),
        );
      return parsed.data;
    },
  );
}
export async function importCsv(owner: string, csv: string) {
  const rows = csvRows(csv, await Category.find({ owner }));
  const key = "csv:" + createHash("sha256").update(csv.trim()).digest("hex");
  await mongoose.connection.transaction(async (session) => {
    await Entry.insertMany(
      rows.map((r, i) => ({ ...r, owner, key: key + ":" + i })),
      { session },
    );
    await Audit.create(
      [
        {
          actor: owner,
          event: "transaction.imported",
          target: String(rows.length),
        },
      ],
      { session },
    );
  });
  return { count: rows.length };
}
export async function exportReport(
  owner: string,
  format: "csv" | "xlsx",
  filters: unknown,
) {
  const { match, order } = query(owner, filters);
  const [items, cats] = await Promise.all([
    Entry.find(match).sort(order).limit(10001).lean<z.infer<typeof entry>[]>(),
    Category.find({ owner }),
  ]);
  if (items.length > 10000)
    throw fault(422, "Narrow your filters to 10,000 rows");
  const names = new Map(cats.map((c) => [c.id, String(c.name)]));
  const totals = new Map<string, number[]>();
  const rows = items.map((x) => {
    const name = safe(names.get(x.category) || "");
    for (const group of [
      "Total",
      "Category Â· " + name,
      "Month Â· " + x.date.slice(0, 7),
    ]) {
      const pair = totals.get(group) || [0, 0];
      pair[x.type === "income" ? 0 : 1] += x.amount;
      totals.set(group, pair);
    }
    return [
      x.date,
      x.type,
      x.amount / 100,
      name,
      x.method,
      safe(x.merchant),
      safe(x.description),
      safe(x.tags.join("|")),
    ];
  });
  if (format === "csv") {
    return {
      contentType: "text/csv",
      body:
        "\uFEFF" +
        [headers, ...rows]
          .map((r) =>
            r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
          )
          .join("\r\n"),
    };
  }
  const book = new ExcelJS.Workbook();
  function sheet(
    title: string,
    head: string[],
    data: any[][],
    columns: number[],
  ) {
    const tab = book.addWorksheet(title, {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    tab.addRow(head);
    tab.addRows(data);
    tab.columns.forEach((col, i) => {
      col.width = i === 0 ? 32 : 24;
      if (columns.includes(i)) col.numFmt = "#,##0.00";
    });
    tab.getRow(1).eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF047857" },
      };
    });
  }
  sheet(
    "Summary",
    ["Group", "Income (INR)", "Expense (INR)", "Net (INR)"],
    Array.from(totals, ([k, [i, e]]) => [k, i / 100, e / 100, (i - e) / 100]),
    [1, 2, 3],
  );
  sheet("Transactions", headers, rows, [2]);
  return {
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    body: Buffer.from(await book.xlsx.writeBuffer()),
  };
}
