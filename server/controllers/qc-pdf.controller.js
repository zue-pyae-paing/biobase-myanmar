
import mongoose from "mongoose";

import {
  generateQcReportPdf,
} from "../services/qc-pdf.service.js";

// --------------------------------------------------
// Export QC PDF
// --------------------------------------------------

export async function exportQcHtmlPdf(req, res, next) {
  try {
    const qcRecordId =
      req.params.qcRecordId ||
      req.query.qcRecordId ||
      req.query.id;

    const category = req.query.category;

    if (
      !qcRecordId ||
      typeof qcRecordId !== "string" ||
      !qcRecordId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "qcRecordId is required.",
      });
    }

    const cleanId = qcRecordId.trim();

    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid qcRecordId format.",
      });
    }

    const result = await generateQcReportPdf({
      qcRecordId: cleanId,
      category,
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "QC record not found.",
      });
    }

    res.setHeader(
      "Content-Type",
      "application/pdf",
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${result.fileName}"`,
    );

    res.setHeader(
      "Content-Length",
      result.buffer.length,
    );

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    return res.send(result.buffer);
  } catch (error) {
    console.error("[QC PDF Export Error]:", error);

    return res.status(500).json({
      success: false,
      message:
        process.env.NODE_ENV === "production"
          ? "Failed to generate QC PDF."
          : error.message,
    });
  }
}
