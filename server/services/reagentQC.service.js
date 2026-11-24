import mongoose from "mongoose";
import createError from "http-errors";

import ReagentQCRecord from "../models/qcReagent.js";
import ReagentLot from "../models/reagentLot.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

const parseLimit = (limit) => {
  const parsedLimit = Number.parseInt(limit, 10);

  if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
    return DEFAULT_LIMIT;
  }

  return Math.min(parsedLimit, MAX_LIMIT);
};

const normalizeSearch = (search) => {
  if (typeof search !== "string") return "";

  return search.trim().slice(0, MAX_SEARCH_LENGTH);
};

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const encodeCursor = (record) => {
  return Buffer.from(
    JSON.stringify({
      createdAt: record.createdAt,
      id: record._id.toString(),
    })
  ).toString("base64url");
};

const decodeCursor = (cursor) => {
  if (!cursor) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8")
    );

    if (
      !decoded.createdAt ||
      !mongoose.isValidObjectId(decoded.id) ||
      Number.isNaN(new Date(decoded.createdAt).getTime())
    ) {
      throw new Error("Invalid cursor");
    }

    return {
      createdAt: new Date(decoded.createdAt),
      id: new mongoose.Types.ObjectId(decoded.id),
    };
  } catch {
    throw createError(400, "Invalid pagination cursor");
  }
};

const buildCursorFilter = (cursorData) => {
  if (!cursorData) return {};

  return {
    $or: [
      { createdAt: { $lt: cursorData.createdAt } },
      {
        createdAt: cursorData.createdAt,
        _id: { $lt: cursorData.id },
      },
    ],
  };
};

const buildPaginationResult = (records, limit) => {
  const hasMore = records.length > limit;
  const data = hasMore ? records.slice(0, limit) : records;

  return {
    data,
    pagination: {
      limit,
      hasMore,
      nextCursor:
        hasMore && data.length > 0
          ? encodeCursor(data[data.length - 1])
          : null,
    },
  };
};

const validateObjectId = (id, fieldName = "ID") => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(400, `Invalid ${fieldName}`);
  }
};

const populateOptions = [
  {
    path: "reagentLotId",
    populate: {
      path: "reagentId",
      select: "reagentName shortName",
    },
  },
  {
    path: "createdBy",
    select: "fullName username email role",
  },
];

const reagentQCService = {
  // GET /reagent-qc?limit=10&cursor=...&search=...&reagentLotId=...
  getAllReagentQC: async ({ limit, cursor, search, reagentLotId } = {}) => {
    const parsedLimit = parseLimit(limit);
    const normalizedSearch = normalizeSearch(search);
    const cursorData = decodeCursor(cursor);

    const filter = {};

    if (reagentLotId) {
      validateObjectId(reagentLotId, "Reagent Lot ID");
      filter.reagentLotId = new mongoose.Types.ObjectId(reagentLotId);
    }

    if (normalizedSearch) {
      const regex = new RegExp(escapeRegex(normalizedSearch), "i");
      filter.$or = [{ knownSampleValue: regex }, { remarks: regex }];
    }

    if (cursorData) {
      Object.assign(filter, buildCursorFilter(cursorData));
    }

    const records = await ReagentQCRecord.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(parsedLimit + 1)
      .populate(populateOptions)
      .lean();

    return buildPaginationResult(records, parsedLimit);
  },

  // GET /reagent-qc/:qcId
  getReagentQCById: async (qcId) => {
    validateObjectId(qcId, "QC record ID");

    const record = await ReagentQCRecord.findById(qcId)
      .populate(populateOptions)
      .lean();

    if (!record) {
      throw createError(404, "Reagent QC record not found");
    }

    return record;
  },

  // POST /reagent-qc
  createReagentQC: async (qcData) => {
    if (!qcData.reagentLotId) {
      throw createError(400, "Reagent Lot ID is required");
    }

    validateObjectId(qcData.reagentLotId, "Reagent Lot ID");

    if (!qcData.createdBy) {
      throw createError(400, "Created by user ID is required");
    }

    validateObjectId(qcData.createdBy, "User ID");

    const lotExists = await ReagentLot.exists({
      _id: qcData.reagentLotId,
    });

    if (!lotExists) {
      throw createError(404, "Reagent lot not found");
    }

    const created = await ReagentQCRecord.create(qcData);

    const record = await ReagentQCRecord.findById(created._id)
      .populate(populateOptions)
      .lean();

    return record;
  },

  // PATCH /reagent-qc/:qcId
  updateReagentQC: async (qcId, updateData) => {
    validateObjectId(qcId, "QC record ID");

    if (!updateData || typeof updateData !== "object" || Object.keys(updateData).length === 0) {
      throw createError(400, "At least one field is required to update");
    }

    const protectedFields = [
      "_id",
      "id",
      "__v",
      "createdAt",
      "updatedAt",
      "createdBy",
    ];

    const safeData = Object.fromEntries(
      Object.entries(updateData).filter(
        ([key]) =>
          !protectedFields.includes(key) &&
          !key.startsWith("$") &&
          !key.includes(".")
      )
    );

    if (Object.keys(safeData).length === 0) {
      throw createError(400, "No valid fields to update");
    }

    if (safeData.reagentLotId) {
      validateObjectId(safeData.reagentLotId, "Reagent Lot ID");

      const lotExists = await ReagentLot.exists({
        _id: safeData.reagentLotId,
      });

      if (!lotExists) {
        throw createError(404, "Reagent lot not found");
      }
    }

    const updatedRecord = await ReagentQCRecord.findByIdAndUpdate(
      qcId,
      { $set: safeData },
      {
        returnDocument: "after",
        runValidators: true,
      }
    )
      .populate(populateOptions)
      .lean();

    if (!updatedRecord) {
      throw createError(404, "Reagent QC record not found");
    }

    return updatedRecord;
  },

  // DELETE /reagent-qc/:qcId
  deleteReagentQC: async (qcId) => {
    validateObjectId(qcId, "QC record ID");

    const deletedRecord = await ReagentQCRecord.findByIdAndDelete(qcId).lean();

    if (!deletedRecord) {
      throw createError(404, "Reagent QC record not found");
    }

    return {
      message: "Reagent QC record deleted successfully",
      deletedRecord,
    };
  },
};

export default reagentQCService;