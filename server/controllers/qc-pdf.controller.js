import mongoose from "mongoose";
import { generateQcReportPdf } from "../services/qc-pdf.service.js";

export async function exportQcHtmlPdf(req, res, next) {
  try {
    const qcRecordId =
      req.params.qcRecordId || req.query.qcRecordId || req.query.id;
    const category = req.query.category;

    if (!qcRecordId || typeof qcRecordId !== "string" || !qcRecordId.trim()) {
      res.status(400).json({ message: "qcRecordId is required." });
      return;
    }

    const cleanId = qcRecordId.trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      res.status(400).json({ message: "Invalid qcRecordId format." });
      return;
    }

    const result = await generateQcReportPdf({
      qcRecordId: cleanId,
      category,
    });

    if (!result) {
      res.status(404).json({ message: "QC record not found." });
      return;
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${result.fileName}"`,
    );
    res.send(result.buffer);
  } catch (err) {
    console.error("[PDF Export 500 Error]:", err);
    res.status(500).json({
      success: false,
      message: err?.message || "Failed to generate QC PDF",
      stack: process.env.NODE_ENV !== "production" ? err?.stack : undefined,
    });
  }
}
