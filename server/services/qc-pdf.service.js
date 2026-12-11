
import mongoose from "mongoose";

import ReagentLot from "../models/reagentLot.js";
import ReagentQCRecord from "../models/qcReagent.js";
import ProgramParameter from "../models/programParameter.js";
import User from "../models/user.js";

import {
  formatDateDash,
  getUserDisplayName,
} from "../templates/qc-pdf.evaluator.js";

import {
  buildPdfBufferWithPdfKit,
} from "../templates/qc-pdf.layout.js";

// --------------------------------------------------
// Generate QC Report PDF
// --------------------------------------------------

export async function generateQcReportPdf({
  qcRecordId,
  category,
}) {
  if (!mongoose.isValidObjectId(qcRecordId)) {
    return null;
  }

  // -----------------------------------------------
  // Find Anchor QC Record
  // -----------------------------------------------

  const anchorRecord = await ReagentQCRecord.findById(
    qcRecordId,
  ).lean();

  if (!anchorRecord) {
    return null;
  }

  const lotId = anchorRecord.reagentLotId;

  // -----------------------------------------------
  // Find All QC Records In Same Lot
  // -----------------------------------------------

  const lotRecords = lotId
    ? await ReagentQCRecord.find({
        reagentLotId: lotId,
      })
        .sort({
          qcDate: 1,
          createdAt: 1,
        })
        .lean()
    : [anchorRecord];

  const recordsToRender =
    lotRecords.length > 0
      ? lotRecords
      : [anchorRecord];

  // -----------------------------------------------
  // Find Users
  // -----------------------------------------------

  const userIds = [
    ...new Set(
      recordsToRender
        .map((record) =>
          record.createdBy
            ? String(record.createdBy)
            : null,
        )
        .filter(
          (id) =>
            id && mongoose.isValidObjectId(id),
        ),
    ),
  ];

  const users = userIds.length
    ? await User.find({
        _id: {
          $in: userIds,
        },
      })
        .select("fullName name username email")
        .lean()
        .catch(() => [])
    : [];

  const userMap = new Map(
    users.map((user) => [
      String(user._id),
      getUserDisplayName(user),
    ]),
  );

  // -----------------------------------------------
  // Find Reagent Lot
  // -----------------------------------------------

  const lotDoc = lotId
    ? await ReagentLot.findById(lotId)
        .populate("reagentId")
        .lean()
        .catch(() => null)
    : null;

  const reagentInfo =
    lotDoc?.reagentId &&
    typeof lotDoc.reagentId === "object"
      ? lotDoc.reagentId
      : null;

  const productName = reagentInfo
    ? reagentInfo.shortName
      ? `${reagentInfo.reagentName || "-"} (${reagentInfo.shortName})`
      : reagentInfo.reagentName || "-"
    : "-";

  const lotNo = lotDoc?.lotNumber || "-";

  const assemblyDate = formatDateDash(
    lotDoc?.assemblyDate,
  );

  // -----------------------------------------------
  // Find Program Parameters
  // -----------------------------------------------

  const lotIds = [
    ...new Set(
      [lotDoc?._id, lotId]
        .filter(Boolean)
        .map(String),
    ),
  ]
    .filter(mongoose.isValidObjectId)
    .map((id) => new mongoose.Types.ObjectId(id));

  const programParameters = lotIds.length
    ? await ProgramParameter.find({
        $or: [
          {
            lotNumberId: {
              $in: lotIds,
            },
          },
          {
            reagentLotId: {
              $in: lotIds,
            },
          },
        ],
      })
        .sort({
          createdAt: -1,
        })
        .lean()
        .catch(() => [])
    : [];

  // -----------------------------------------------
  // Get Unit From Program Parameters
  // -----------------------------------------------

  const unit =
    programParameters.find(
      (parameter) =>
        typeof parameter.unit === "string" &&
        parameter.unit.trim(),
    )?.unit?.trim() || "";

  // -----------------------------------------------
  // Prepare QC Records
  // -----------------------------------------------

  const qcRecords = recordsToRender.map((record) => {
    const creatorKey = record.createdBy
      ? String(record.createdBy)
      : "";

    const testedBy =
      userMap.get(creatorKey) ||
      (record.createdBy &&
      typeof record.createdBy === "object"
        ? getUserDisplayName(record.createdBy)
        : creatorKey || "-");

    return {
      qcDate: formatDateDash(record.qcDate),

      qcValue: record.qcValue ?? 0,

      qcRange: record.qcRange ?? "-",

      qcResult: record.qcResult ?? 0,

      knownSampleValue:
        record.knownSampleValue ?? "-",

      knownSampleResult:
        record.knownSampleResult ?? 0,

      precision: Array.isArray(record.precision)
        ? record.precision
        : [],

      testedBy,

      remarks: record.remarks ?? "-",

      unit,
    };
  });

  // -----------------------------------------------
  // Generate PDF
  // -----------------------------------------------

  const buffer = await buildPdfBufferWithPdfKit({
    category:
      typeof category === "string" && category.trim()
        ? category.trim()
        : "Biochemistry",

    productName,
    lotNo,
    assemblyDate,
    qcRecords,
    programParameters,
  });

  // -----------------------------------------------
  // File Name
  // -----------------------------------------------

  const safeLotNo = String(lotNo).replace(
    /[^a-zA-Z0-9_-]/g,
    "-",
  );

  return {
    buffer,

    fileName: `biobase-qc-${safeLotNo}-${lotId || anchorRecord._id}.pdf`,
  };
}
