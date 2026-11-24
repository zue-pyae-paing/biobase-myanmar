import mongoose from "mongoose";
import createError from "http-errors";

import Reagent from "../models/reagent.js";
import ReagentLot from "../models/reagentLot.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

const REAGENT_POPULATE = {
  path: "userId",
  select: "username email",
};

// ---------- Input helpers ----------

const validateObjectId = (id, fieldName = "ID") => {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
    throw createError(400, `Invalid ${fieldName}`);
  }
};

const parseLimit = (value) => {
  if (value === undefined || value === null || value === "") {
    return DEFAULT_LIMIT;
  }

  const limit = Number(value);

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw createError(
      400,
      `Limit must be an integer between 1 and ${MAX_LIMIT}`,
    );
  }

  return limit;
};

const normalizeSearch = (value) => {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  if (typeof value !== "string") {
    throw createError(400, "Search must be a string");
  }

  const search = value.trim();

  if (search.length > MAX_SEARCH_LENGTH) {
    throw createError(
      400,
      `Search cannot exceed ${MAX_SEARCH_LENGTH} characters`,
    );
  }

  return search;
};

// Treat search text as literal text, not user-supplied regex.
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

//
const encodeCursor = (document) => {
  const payload = {
    createdAt: new Date(document.createdAt).toISOString(),
    id: String(document._id),
  };

  return Buffer.from(JSON.stringify(payload)).toString("base64url");
};

const decodeCursor = (cursor) => {
  if (cursor === undefined || cursor === null || cursor === "") {
    return null;
  }

  if (typeof cursor !== "string" || cursor.length > 500) {
    throw createError(400, "Invalid cursor");
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );

    if (
      !decoded ||
      typeof decoded.createdAt !== "string" ||
      typeof decoded.id !== "string" ||
      !mongoose.isValidObjectId(decoded.id)
    ) {
      throw new Error("Invalid cursor payload");
    }

    const createdAt = new Date(decoded.createdAt);

    if (
      !Number.isFinite(createdAt.getTime()) ||
      createdAt.toISOString() !== decoded.createdAt
    ) {
      throw new Error("Invalid cursor timestamp");
    }

    // Reject noncanonical encodings.
    if (Buffer.from(cursor, "base64url").toString("base64url") !== cursor) {
      throw new Error("Invalid cursor encoding");
    }

    return {
      createdAt,
      id: new mongoose.Types.ObjectId(decoded.id),
    };
  } catch {
    throw createError(400, "Invalid cursor");
  }
};

// Stable descending order:
// createdAt DESC, _id DESC
const buildCursorFilter = (cursor) => {
  if (!cursor) {
    return {};
  }

  return {
    $or: [
      {
        createdAt: { $lt: cursor.createdAt },
      },
      {
        createdAt: cursor.createdAt,
        _id: { $lt: cursor.id },
      },
    ],
  };
};

const buildInfiniteResult = (documents, limit) => {
  const hasMore = documents.length > limit;
  const data = hasMore ? documents.slice(0, limit) : documents;

  const lastDocument = data[data.length - 1];

  return {
    data,
    nextCursor: hasMore && lastDocument ? encodeCursor(lastDocument) : null,
    hasMore,
  };
};

// ---------- Update helpers ----------

const assertUpdateObject = (updateData) => {
  if (
    !updateData ||
    typeof updateData !== "object" ||
    Array.isArray(updateData) ||
    Object.getPrototypeOf(updateData) !== Object.prototype
  ) {
    throw createError(400, "Invalid update data");
  }

  const entries = Object.entries(updateData);

  if (entries.length === 0) {
    throw createError(400, "At least one field is required");
  }

  // Prevent operator injection through request bodies.
  if (entries.some(([key]) => key.startsWith("$") || key.includes("."))) {
    throw createError(400, "Invalid update field");
  }
};

const sanitizeUpdate = (updateData, protectedFields) => {
  assertUpdateObject(updateData);

  const result = Object.fromEntries(
    Object.entries(updateData).filter(([key]) => !protectedFields.has(key)),
  );

  if (Object.keys(result).length === 0) {
    throw createError(400, "No editable fields provided");
  }

  return result;
};

const reagentProtectedFields = new Set([
  "_id",
  "id",
  "__v",
  "createdAt",
  "updatedAt",
  "userId",
]);

const lotProtectedFields = new Set([
  "_id",
  "id",
  "__v",
  "createdAt",
  "updatedAt",
  "reagentId",
]);

// ---------- Service ----------

const reagentService = {
  // GET /api/reagents?limit=10&cursor=...&search=...

  getAllReagents: async (limit, cursor, search) => {
    const safeLimit = parseLimit(limit);
    const safeCursor = decodeCursor(cursor);
    const searchValue = normalizeSearch(search);

    const filter = {};

    // Search by reagentName
    if (searchValue) {
      const regex = new RegExp(escapeRegex(searchValue), "i");
      filter.reagentName = regex;
    }

    const cursorFilter = buildCursorFilter(safeCursor);

    // Combine cursor and search filters with AND
    const finalFilter = safeCursor ? { $and: [filter, cursorFilter] } : filter;

    const documents = await Reagent.aggregate([
      // 1. Filter
      {
        $match: finalFilter,
      },

      // 2. Sort
      {
        $sort: { createdAt: -1, _id: -1 },
      },

      // 3. Pagination
      {
        $limit: safeLimit + 1,
      },

      // 4. Join ReagentLot collection
      {
        $lookup: {
          from: ReagentLot.collection.name,
          localField: "_id",
          foreignField: "reagentId",
          as: "lots",
        },
      },

      // 5. Count lots
      {
        $addFields: {
          lotCount: {
            $size: "$lots",
          },
        },
      },

      // 6. Remove temporary lots array
      {
        $project: {
          lots: 0,
        },
      },
    ]);

    return buildInfiniteResult(documents, safeLimit);
  },

  // POST /api/reagents
  createReagent: async (reagentData, userId) => {
    const reagent = await Reagent.create({
      ...reagentData,
      createdBy: userId,
    });

    return {
      message: "Reagent created successfully",
      data: reagent,
    };
  },

  getReagentById: async (reagentId, limit, cursor, search) => {
    validateObjectId(reagentId, "reagent ID");

    const safeLimit = parseLimit(limit);
    const safeCursor = decodeCursor(cursor);
    const searchValue = normalizeSearch(search);

    const reagent = await Reagent.findById(reagentId).lean();

    if (!reagent) {
      throw createError(404, "Reagent not found");
    }

    const filter = {
      reagentId: reagent._id,
    };

    if (searchValue) {
      const regex = new RegExp(escapeRegex(searchValue), "i");

      filter.$or = [{ lotNumber: regex }, { batchNumber: regex }];
    }

    const cursorFilter = buildCursorFilter(safeCursor);

    const finalFilter = safeCursor ? { $and: [filter, cursorFilter] } : filter;

    const [lotCount, documents] = await Promise.all([
      ReagentLot.countDocuments({ reagentId: reagent._id }),
      ReagentLot.find(finalFilter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(safeLimit + 1)
        .lean(),
    ]);

    const lotsResult = buildInfiniteResult(documents, safeLimit);

    return {
      ...reagent,
      lotCount,
      lots: lotsResult.data,
      lotsPagination: {
        nextCursor: lotsResult.nextCursor,
        hasMore: lotsResult.hasMore,
      },
    };
  },

  // POST /api/reagents/:reagentId/lots
  createReagentLot: async (reagentId, reagentLotData) => {
    validateObjectId(reagentId, "reagent ID");

    const reagentExists = await Reagent.exists({
      _id: reagentId,
    });

    if (!reagentExists) {
      throw createError(404, "Reagent not found");
    }

    const reagentLot = await ReagentLot.create({
      ...reagentLotData,
      reagentId,
    });

    return {
      message: "Reagent lot created successfully",
      data: reagentLot,
    };
  },

  // PATCH /api/reagents/:reagentId
  updateReagent: async (reagentId, updateData) => {
    validateObjectId(reagentId, "reagent ID");

    const safeUpdate = sanitizeUpdate(updateData, reagentProtectedFields);

    const reagent = await Reagent.findByIdAndUpdate(
      reagentId,
      { $set: safeUpdate },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!reagent) {
      throw createError(404, "Reagent not found");
    }

    return reagent;
  },

  // PATCH /api/reagent-lots/:lotId
  updateReagentLot: async (lotId, updateData) => {
    validateObjectId(lotId, "reagent lot ID");

    const safeUpdate = sanitizeUpdate(updateData, lotProtectedFields);

    const reagentLot = await ReagentLot.findByIdAndUpdate(
      lotId,
      { $set: safeUpdate },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!reagentLot) {
      throw createError(404, "Reagent lot not found");
    }

    return reagentLot;
  },
  // Delete reagent lot by ID
  deleteReagentLotById: async (lotId) => {
    validateObjectId(lotId, "reagent lot ID");

    const reagentLot = await ReagentLot.findByIdAndDelete(lotId);

    if (!reagentLot) {
      throw createError(404, "Reagent lot not found");
    }

    return {
      message: "Reagent lot deleted successfully",
      data: reagentLot,
    };
  },

  // DELETE /api/reagents/:reagentId
  // Hard delete: use only if permanent deletion is allowed by policy.
  deleteReagent: async (reagentId) => {
    validateObjectId(reagentId, "reagent ID");

    const reagent = await Reagent.findById(reagentId);

    if (!reagent) {
      throw createError(404, "Reagent not found");
    }

    try {
      // 1. Delete related QC records here
      // Example only: use your actual QC model and relation.
      // await ReagentQCRecord.deleteMany({ reagentId });

      // 2. Delete related reagent lots
      await ReagentLot.deleteMany({ reagentId });

      // 3. Delete reagent
      await Reagent.deleteOne({ _id: reagentId });

      return {
        message: "Reagent and related lots/QC records deleted successfully",
      };
    } catch (error) {
      throw error;
    }
  },
};

export default reagentService;
