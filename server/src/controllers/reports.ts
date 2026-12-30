import { Router } from "express";
import { reportFormat, upload } from "../validators/reports";
export function createReportsRouter(
  service: Pick<
    typeof import("../services/reports"),
    "importCsv" | "exportReport"
  >,
) {
  const reports = Router();
  reports.post("/import", async (req, res) => {
    res
      .status(201)
      .json(
        await service.importCsv(res.locals.owner, upload.parse(req.body).csv),
      );
  });
  reports.get("/export/:format", async (req, res) => {
    const format = reportFormat.parse(req.params.format);
    const { contentType, body } = await service.exportReport(
      res.locals.owner,
      format,
      req.query,
    );
    res
      .attachment("SpendWise." + format)
      .type(contentType)
      .send(body);
  });
  return reports;
}
