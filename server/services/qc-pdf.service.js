import mongoose from "mongoose";
import ReagentLot from "../models/reagentLot.js";
import ReagentQCRecord from "../models/qcReagent.js";
import ProgramParameter from "../models/programParameter.js";
import {
  formatDateDash,
  getUserDisplayName,
} from "../templates/qc-pdf.evaluator.js";
import { buildPdfBufferWithPdfKit } from "../templates/qc-pdf.layout.js";

export async function generateQcReportPdf({ qcRecordId, category }) {
  const anchorRecord = await ReagentQCRecord.findById(qcRecordId).lean();
  if (!anchorRecord) {
    return null;
  }

  const lotId = anchorRecord.reagentLotId;

  const lotRecords = lotId
    ? await ReagentQCRecord.find({ reagentLotId: lotId })
        .sort({ qcDate: 1, createdAt: 1 })
        .lean()
    : [anchorRecord];

  const recordsToRender = lotRecords.length > 0 ? lotRecords : [anchorRecord];

  const userIds = [
    ...new Set(
      recordsToRender
        .map((r) => r.createdBy && String(r.createdBy))
        .filter((id) => id && mongoose.isValidObjectId(id)),
    ),
  ];

  const userMap = new Map();
  if (userIds.length > 0) {
    const UserModel = (await import("../models/user.js")).default;
    const users = await UserModel.find({ _id: { $in: userIds } })
      .select("fullName name username email")
      .lean()
      .catch(() => []);
    for (const u of users) {
      userMap.set(String(u._id), getUserDisplayName(u));
    }
  }

  const lotDoc = lotId
    ? await ReagentLot.findById(lotId)
        .populate("reagentId")
        .lean()
        .catch(() => null)
    : null;

  const reagentInfo =
    lotDoc && typeof lotDoc.reagentId === "object" && lotDoc.reagentId !== null
      ? lotDoc.reagentId
      : null;

  const productName = reagentInfo
    ? reagentInfo.shortName
      ? `${reagentInfo.reagentName} (${reagentInfo.shortName})`
      : reagentInfo.reagentName || "-"
    : "-";

  const lotNo = lotDoc?.lotNumber || "-";
  const assemblyDate = formatDateDash(lotDoc?.assemblyDate);

  const lotIds = [lotDoc?._id, lotId].filter(Boolean);
  const programParams =
    lotIds.length > 0
      ? await ProgramParameter.find({
          $or: [
            { lotNumberId: { $in: lotIds } },
            { reagentLotId: { $in: lotIds } },
          ],
        })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

  const qcRecords = recordsToRender.map((rec) => {
    const creatorKey = rec.createdBy ? String(rec.createdBy) : "";
    const testedBy =
      userMap.get(creatorKey) ||
      (typeof rec.createdBy === "object"
        ? getUserDisplayName(rec.createdBy)
        : creatorKey || "-");

    return {
      qcDate: formatDateDash(rec.qcDate),
      qcValue: rec.qcValue ?? 0,
      qcRange: rec.qcRange,
      qcResult: rec.qcResult ?? 0,
      knownSampleValue: rec.knownSampleValue ?? "-",
      knownSampleResult: rec.knownSampleResult ?? 0,
      precision: Array.isArray(rec.precision) ? rec.precision : [],
      testedBy,
      remarks: rec.remarks ?? "-",
    };
  });

  const buffer = await buildPdfBufferWithPdfKit({
    category:
      typeof category === "string" && category.trim()
        ? category.trim()
        : "Biochemistry",
    productName,
    lotNo,
    assemblyDate,
    qcRecords,
    programParameters: programParams,
  });

  return {
    buffer,
    fileName: `biobase-qc-${lotNo}-${lotId || anchorRecord._id}.pdf`,
  };
}