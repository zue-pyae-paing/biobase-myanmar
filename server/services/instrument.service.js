import mongoose from "mongoose";
import { Instrument } from "../models/instrument.js";
import { Customer } from "../models/customer.js";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function createInstrument(payload) {
  return await Instrument.create({
    name: payload.name.trim(),
    brand: payload.brand.trim(),
    category: payload.category?.trim() || undefined,
  });
}

export async function listInstruments({ search, brand, category, cursor, limit = 20 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const filter = {};

  if (brand) {
    filter.brand = new RegExp(`^${escapeRegex(brand)}$`, "i");
  }

  if (category) {
    filter.category = new RegExp(`^${escapeRegex(category)}$`, "i");
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: regex },
      { brand: regex },
      { category: regex },
    ];
  }

  if (cursor) {
    if (!mongoose.Types.ObjectId.isValid(cursor)) {
      throw createHttpError(400, "Invalid cursor");
    }
    filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const docs = await Instrument.find(filter)
    .sort({ _id: -1 })
    .limit(safeLimit + 1)
    .lean();

  const hasMore = docs.length > safeLimit;
  const items = hasMore ? docs.slice(0, safeLimit) : docs;
  const nextCursor = hasMore && items.length > 0 ? String(items[items.length - 1]._id) : null;

  return {
    items,
    pagination: {
      limit: safeLimit,
      hasMore,
      nextCursor,
    },
  };
}

export async function getInstrumentById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid instrument ID");
  }

  const instrumentObjectId = new mongoose.Types.ObjectId(id);

  const [instrument, matchedCustomers] = await Promise.all([
    Instrument.findById(instrumentObjectId).lean(),
    Customer.find({ "instruments.instrumentId": instrumentObjectId })
      .select("name code phone city contactPerson isActive instruments")
      .sort({ name: 1 })
      .lean(),
  ]);

  if (!instrument) {
    throw createHttpError(404, "Instrument not found");
  }

  // Customer တစ်ခုချင်းစီမှာ ဒီ instrument နဲ့ သက်ဆိုင်တဲ့ entry တွေကို ထုတ်ယူထားသည်
  const customers = [];
  for (const cust of matchedCustomers) {
    const matchingEntries = (cust.instruments || []).filter(
      (item) => String(item.instrumentId) === String(instrumentObjectId)
    );

    for (const entry of matchingEntries) {
      customers.push({
        _id: cust._id,
        name: cust.name,
        code: cust.code,
        phone: cust.phone,
        city: cust.city,
        contactPerson: cust.contactPerson,
        isActive: cust.isActive,
        customerInstrumentId: entry._id,
        serialNo: entry.serialNo,
        status: entry.status,
        installDate: entry.installDate ?? null,
        warrantyExpiresAt: entry.warrantyExpiresAt ?? null,
      });
    }
  }

  return {
    ...instrument,
    customers,
  };
}

export async function updateInstrumentById(id, payload) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid instrument ID");
  }

  const updateData = { ...payload };
  if (typeof updateData.name === "string") updateData.name = updateData.name.trim();
  if (typeof updateData.brand === "string") updateData.brand = updateData.brand.trim();
  if (typeof updateData.category === "string") {
    updateData.category = updateData.category.trim() || undefined;
  }

  const updated = await Instrument.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
  }).lean();

  if (!updated) {
    throw createHttpError(404, "Instrument not found");
  }

  return updated;
}

export async function deleteInstrumentById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid instrument ID");
  }

  // Customer ထဲမှာ ဒီ instrument ကို အသုံးပြုထားသေးရင် ဖျက်ခွင့်မပေးဘဲ 409 ပြန်သည်
  const inUse = await Customer.exists({
    "instruments.instrumentId": new mongoose.Types.ObjectId(id),
  });
  if (inUse) {
    throw createHttpError(
      409,
      "Cannot delete instrument because it is assigned to one or more customers"
    );
  }

  const deleted = await Instrument.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw createHttpError(404, "Instrument not found");
  }

  return deleted;
}