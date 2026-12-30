import { Router } from "express";
import { id } from "../validators/common";
import {
  category,
  entry,
  bulk,
  version,
  idempotencyKey,
} from "../validators/ledger";
export function createLedgerRouter(
  service: Pick<
    typeof import("../services/ledger"),
    | "listCategories"
    | "createCategory"
    | "updateCategory"
    | "listEntries"
    | "createEntry"
    | "updateEntry"
    | "deleteEntries"
  >,
) {
  const ledger = Router();
  ledger.get("/categories", async (_req, res) => {
    res.json(await service.listCategories(res.locals.owner));
  });
  ledger.post("/categories", async (req, res) => {
    res
      .status(201)
      .json(
        await service.createCategory(
          res.locals.owner,
          category.parse(req.body),
        ),
      );
  });
  ledger.put("/categories/:id", async (req, res) => {
    res.json(
      await service.updateCategory(
        res.locals.owner,
        id.parse(req.params.id),
        category.extend({ version }).parse(req.body),
      ),
    );
  });
  ledger.get("/transactions", async (req, res) => {
    res.json(await service.listEntries(res.locals.owner, req.query));
  });
  ledger.post("/transactions", async (req, res) => {
    const { inserted, item } = await service.createEntry(
      res.locals.owner,
      entry.parse(req.body),
      idempotencyKey.parse(req.get("Idempotency-Key")),
    );
    res.status(inserted ? 201 : 200).json(item);
  });
  ledger.put("/transactions/:id", async (req, res) => {
    res.json(
      await service.updateEntry(
        res.locals.owner,
        id.parse(req.params.id),
        entry.extend({ version }).parse(req.body),
      ),
    );
  });
  ledger.delete("/transactions", async (req, res) => {
    res.json(
      await service.deleteEntries(res.locals.owner, bulk.parse(req.body).ids),
    );
  });
  ledger.delete("/transactions/:id", async (req, res) => {
    res.json(
      await service.deleteEntries(res.locals.owner, [id.parse(req.params.id)]),
    );
  });
  return ledger;
}
