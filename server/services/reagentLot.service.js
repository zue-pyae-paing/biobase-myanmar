import mongoose from "mongoose";
import createError from "http-errors";

import ReagentLot from "../models/reagentLot.js";

import ReagentQC from "../models/qcReagent.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const MAX_SEARCH_LENGTH = 100;

const parseLimit = (limit) => {
  const parsed = Number.parseInt(limit, 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return DEFAULT_LIMIT;
  }
  return Math.min(parsed, MAX_LIMIT);
};

const normalizeSearch = (search) => {
  if (typeof search !== "string") return "";
  return search.trim().slice(0, MAX_SEARCH_LENGTH);
};

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const reagentLotService = {
  getAllReagentsLots: async ({ limit, search, reagentId } = {}) => {
    const parsedLimit = parseLimit(limit);
    const normalizedSearch = normalizeSearch(search);

    const filter = {};

    if (reagentId && mongoose.Types.ObjectId.isValid(reagentId)) {
      filter.reagentId = new mongoose.Types.ObjectId(reagentId);
    }

    if (normalizedSearch) {
      const regex = new RegExp(escapeRegex(normalizedSearch), "i");
      filter.$or = [{ lotNumber: regex }, { batchNumber: regex }];
    }

    const lots = await ReagentLot.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(parsedLimit)
      .populate("reagentId", "reagentName shortName")
      .lean();

    if (!lots) {
      throw createError(404, "No reagent lots found");
    }

    return lots;
  },

  getReagentLotById: async (lotId) => {
    if (!mongoose.Types.ObjectId.isValid(lotId)) {
      throw createError(400, "Invalid reagent lot ID");
    }

    const lot = await ReagentLot.findById(lotId)
      .populate("reagentId", "reagentName shortName")
      .lean();

    if (!lot) {
      throw createError(404, "Reagent lot not found");
    }

    // ReagentQC model ထဲမှာ lot ကိုညွှန်းတဲ့ field က `reagentLotId` မဟုတ်ဘဲ `lotId` ဆိုရင် `reagentLotId` နေရာမှာ `lotId` ပြောင်းပါ
    const qcRecords = await ReagentQC.find({ reagentLotId: lot._id })
      .sort({ qcDate: 1, createdAt: 1 })
      .lean();

    return {
      ...lot,
      qcRecords,
    };
  },
};

export default reagentLotService;