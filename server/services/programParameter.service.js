import mongoose from "mongoose";
import ProgramParameter from "../models/programParameter.js";
import ReagentLot from "../models/reagentLot.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const SORTABLE_FIELDS = new Set([
  "createdAt",
  "method",
  "priWave",
  "senWave",
  "unit",
  "zeroSetting",
  "startPoint",
  "endPoint",
  "sampleVolume",
  "r1Vol",
  "r2Vol",
  "temperature",
]);

const createError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const validateObjectId = (id, label = "ID") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(400, `Invalid ${label}`);
  }
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseLimit = (limit) => {
  if (limit === undefined || limit === null || limit === "") {
    return DEFAULT_LIMIT;
  }
  const parsed = Number(limit);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw createError(400, "Invalid limit parameter");
  }
  return Math.min(parsed, MAX_LIMIT);
};

const encodeCursor = (id) => Buffer.from(String(id), "utf8").toString("base64");

const decodeCursor = (cursor) => {
  if (!cursor) return null;
  try {
    const decoded = Buffer.from(String(cursor), "base64").toString("utf8");
    if (!mongoose.Types.ObjectId.isValid(decoded)) {
      throw createError(400, "Invalid cursor");
    }
    return new mongoose.Types.ObjectId(decoded);
  } catch (err) {
    if (err?.statusCode) throw err;
    throw createError(400, "Invalid cursor");
  }
};

const resolveSort = (sortBy, sortOrder) => {
  const field = sortBy && SORTABLE_FIELDS.has(sortBy) ? sortBy : "createdAt";
  const direction = sortOrder === "asc" ? 1 : -1;

  const sortSpec =
    field === "_id"
      ? { _id: direction }
      : { [field]: direction, _id: direction };

  return { field, direction, sortSpec };
};

export const programParameterService = {
  createProgramParameter: async (payload) => {
    validateObjectId(payload.lotNumberId, "lot number ID");

    const lotExists = await ReagentLot.exists({ _id: payload.lotNumberId });
    if (!lotExists) {
      throw createError(404, "Reagent lot not found");
    }

    const existingParameter = await ProgramParameter.findOne({
      lotNumberId: payload.lotNumberId,
    }).lean();
    if (existingParameter) {
      throw createError(
        409,
        "Program parameter already exists for this reagent lot",
      );
    }

    const created = await ProgramParameter.create(payload);
    return created.toObject();
  },

  getProgramParameters: async ({
    lotNumberId,
    search,
    sortBy,
    sortOrder,
    cursor,
    limit,
  } = {}) => {
    const safeLimit = parseLimit(limit);
    const cursorObjectId = decodeCursor(cursor);
    const { direction, sortSpec } = resolveSort(sortBy, sortOrder);

    const conditions = [];

    if (lotNumberId) {
      validateObjectId(lotNumberId, "lot number ID");
      conditions.push({
        lotNumberId: new mongoose.Types.ObjectId(lotNumberId),
      });
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
      const regex = new RegExp(escapeRegex(trimmedSearch), "i");
      conditions.push({
        $or: [
          { method: regex },
          { priWave: regex },
          { senWave: regex },
          { unit: regex },
          { zeroSetting: regex },
        ],
      });
    }

    if (cursorObjectId) {
      conditions.push({
        _id:
          direction === -1 ? { $lt: cursorObjectId } : { $gt: cursorObjectId },
      });
    }

    const queryFilter =
      conditions.length === 0
        ? {}
        : conditions.length === 1
          ? conditions[0]
          : { $and: conditions };

    const docs = await ProgramParameter.find(queryFilter)
      .sort(sortSpec)
      .limit(safeLimit + 1)
      .lean();

    const hasMore = docs.length > safeLimit;
    const data = hasMore ? docs.slice(0, safeLimit) : docs;
    const nextCursor =
      hasMore && data.length > 0
        ? encodeCursor(data[data.length - 1]._id)
        : null;

    return {
      data,
      pagination: {
        nextCursor,
        hasMore,
      },
    };
  },

  getProgramParameterById: async (parameterId) => {
    validateObjectId(parameterId, "program parameter ID");

    const parameter = await ProgramParameter.findById(parameterId)
      .populate({
        path: "lotNumberId",
        select: "lotNumber reagentId",
        populate: {
          path: "reagentId",
          select: "reagentName shortName",
        },
      })
      .lean();
   
    if (!parameter) {
      throw createError(404, "Program parameter not found");
    }

    const lot =
      parameter.lotNumberId && typeof parameter.lotNumberId === "object"
        ? parameter.lotNumberId
        : null;

    const reagent =
      lot?.reagentId && typeof lot.reagentId === "object"
        ? lot.reagentId
        : null;

    return {
      ...parameter,
      lotNumber: lot?.lotNumber ?? null,
      reagentName: reagent?.reagentName ?? null,
      shortName: reagent?.shortName ?? null,
    };
  },

  getProgramParameterByLotId: async (lotNumberId) => {
    validateObjectId(lotNumberId, "lot number ID");

    const parameter = await ProgramParameter.findOne({ lotNumberId }).lean();
    if (!parameter) {
      throw createError(404, "Program parameter not found for this lot");
    }

    return parameter;
  },

  updateProgramParameter: async (parameterId, payload) => {
    validateObjectId(parameterId, "program parameter ID");

    const updated = await ProgramParameter.findByIdAndUpdate(
      parameterId,
      { $set: payload },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) {
      throw createError(404, "Program parameter not found");
    }

    return updated;
  },

  deleteProgramParameter: async (parameterId) => {
    validateObjectId(parameterId, "program parameter ID");

    const deleted =
      await ProgramParameter.findByIdAndDelete(parameterId).lean();
    if (!deleted) {
      throw createError(404, "Program parameter not found");
    }

    return deleted;
  },
};
