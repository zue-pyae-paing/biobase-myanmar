import crypto from "crypto";
import mongoose from "mongoose";
import { Customer } from "../models/customer.js";
import { Instrument } from "../models/instrument.js";
import { ServiceRecord } from "../models/serviceRecord.js";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function randomSixCode() {
  const bytes = crypto.randomBytes(6);
  let result = "";
  for (let i = 0; i < 6; i += 1) {
    result += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return result;
}

async function generateUniqueCustomerCode(maxAttempts = 10) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = randomSixCode();
    const exists = await Customer.exists({ code: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw createHttpError(500, "Failed to generate unique customer code");
}

function getOneMonthAgoDate(fromDate = new Date()) {
  const date = new Date(fromDate);
  date.setMonth(date.getMonth() - 1);
  return date;
}

export async function createCustomer(payload) {
  const normalizedCode =
    payload.code && payload.code.trim().length > 0
      ? payload.code.trim().toUpperCase()
      : await generateUniqueCustomerCode();

  try {
    return await Customer.create({
      ...payload,
      code: normalizedCode,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw createHttpError(409, "Customer with this code already exists");
    }
    throw err;
  }
}

export async function listCustomers({ search, city, isActive, cursor, limit = 20 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const filter = {};

  if (city) {
    filter.city = new RegExp(`^${escapeRegex(city)}$`, "i");
  }

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  } else if (typeof isActive === "string" && isActive !== "") {
    filter.isActive = isActive === "true";
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: regex },
      { code: regex },
      { phone: regex },
      { contactPerson: regex },
      { city: regex },
      { "instruments.serialNo": regex },
    ];
  }

  if (cursor) {
    if (!mongoose.Types.ObjectId.isValid(cursor)) {
      throw createHttpError(400, "Invalid cursor");
    }
    filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const docs = await Customer.find(filter)
    .populate("instruments.instrumentId", "name brand category")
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

export async function getCustomerById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  const customerObjectId = new mongoose.Types.ObjectId(id);
  const oneMonthAgo = getOneMonthAgoDate();

  const [customer, recentServiceRecords] = await Promise.all([
    Customer.findById(customerObjectId)
      .populate("instruments.instrumentId", "name brand category")
      .lean(),
    ServiceRecord.find({
      customerId: customerObjectId,
      servicedAt: { $gte: oneMonthAgo },
    })
      .sort({ servicedAt: -1 })
      .populate("instrumentId", "name brand category")
      .populate("engineerIds", "name email role")
      .lean(),
  ]);

  if (!customer) {
    throw createHttpError(404, "Customer not found");
  }

  return {
    ...customer,
    recentServiceRecords,
    serviceWindow: {
      from: oneMonthAgo,
      to: new Date(),
      period: "1_month",
    },
  };
}

export async function addInstrumentToCustomer(customerId, payload) {
  if (!mongoose.Types.ObjectId.isValid(customerId)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw createHttpError(404, "Customer not found");
  }

  const instrument = await Instrument.findById(payload.instrumentId);
  if (!instrument) {
    throw createHttpError(404, "Instrument not found");
  }

  const normalizedSerial = payload.serialNo.trim();
  const duplicateSerial = await Customer.exists({
    "instruments.serialNo": new RegExp(`^${escapeRegex(normalizedSerial)}$`, "i"),
  });
  if (duplicateSerial) {
    throw createHttpError(409, "Instrument with this serial number already exists");
  }

  customer.instruments.push({
    instrumentId: instrument._id,
    serialNo: normalizedSerial,
    status: payload.status ?? "owned",
    installDate: payload.installDate ?? null,
    warrantyExpiresAt: payload.warrantyExpiresAt ?? null,
  });

  await customer.save();

  const updated = await Customer.findById(customerId)
    .populate("instruments.instrumentId", "name brand category")
    .lean();

  return updated.instruments[updated.instruments.length - 1];
}

export async function updateCustomerById(id, payload) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  const updateData = { ...payload };
  if (typeof updateData.code === "string") {
    updateData.code = updateData.code.trim().toUpperCase();
  }

  try {
    const updated = await Customer.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("instruments.instrumentId", "name brand category")
      .lean();

    if (!updated) {
      throw createHttpError(404, "Customer not found");
    }

    return updated;
  } catch (err) {
    if (err.code === 11000) {
      throw createHttpError(409, "Customer with this code already exists");
    }
    throw err;
  }
}

export async function deleteCustomerById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  const deleted = await Customer.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw createHttpError(404, "Customer not found");
  }

  await ServiceRecord.deleteMany({ customerId: deleted._id });

  return deleted;
}

export async function removeInstrumentFromCustomer(customerId, customerInstrumentId) {
  if (!mongoose.Types.ObjectId.isValid(customerId)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  if (!mongoose.Types.ObjectId.isValid(customerInstrumentId)) {
    throw createHttpError(400, "Invalid customer instrument ID");
  }

  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw createHttpError(404, "Customer not found");
  }

  const targetItem = customer.instruments.id(customerInstrumentId);
  if (!targetItem) {
    throw createHttpError(404, "Customer instrument not found");
  }

  targetItem.deleteOne();
  await customer.save();

  return await Customer.findById(customerId)
    .populate("instruments.instrumentId", "name brand category")
    .lean();
}

function normalizeDateInput(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

export async function getCustomerInstrumentById(customerId, customerInstrumentId) {
  if (!mongoose.Types.ObjectId.isValid(customerId)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  if (!mongoose.Types.ObjectId.isValid(customerInstrumentId)) {
    throw createHttpError(400, "Invalid customer instrument ID");
  }

  const customer = await Customer.findById(customerId)
    .populate("instruments.instrumentId", "name brand category")
    .lean();

  if (!customer) {
    throw createHttpError(404, "Customer not found");
  }

  const targetItem = (customer.instruments || []).find(
    (item) => String(item._id) === String(customerInstrumentId),
  );

  if (!targetItem) {
    throw createHttpError(404, "Customer instrument not found");
  }

  return targetItem;
}

export async function updateCustomerInstrument(
  customerId,
  customerInstrumentId,
  payload = {},
) {
  if (!mongoose.Types.ObjectId.isValid(customerId)) {
    throw createHttpError(400, "Invalid customer ID");
  }

  if (!mongoose.Types.ObjectId.isValid(customerInstrumentId)) {
    throw createHttpError(400, "Invalid customer instrument ID");
  }

  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw createHttpError(404, "Customer not found");
  }

  const targetItem = customer.instruments.id(customerInstrumentId);
  if (!targetItem) {
    throw createHttpError(404, "Customer instrument not found");
  }

  const rawSerial = payload.serialNo ?? payload.serialNumber;
  if (rawSerial !== undefined) {
    const normalizedSerial = String(rawSerial).trim();
    if (!normalizedSerial) {
      throw createHttpError(400, "Serial number is required");
    }

    const duplicateInOtherCustomer = await Customer.exists({
      _id: { $ne: customer._id },
      "instruments.serialNo": new RegExp(
        `^${escapeRegex(normalizedSerial)}$`,
        "i",
      ),
    });

    const duplicateInSameCustomer = customer.instruments.some(
      (item) =>
        String(item._id) !== String(targetItem._id) &&
        String(item.serialNo || "").toLowerCase() ===
          normalizedSerial.toLowerCase(),
    );

    if (duplicateInOtherCustomer || duplicateInSameCustomer) {
      throw createHttpError(
        409,
        "Instrument with this serial number already exists",
      );
    }

    targetItem.serialNo = normalizedSerial;
  }

  if (payload.instrumentId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(payload.instrumentId)) {
      throw createHttpError(400, "Invalid instrument ID");
    }
    const instrument = await Instrument.findById(payload.instrumentId);
    if (!instrument) {
      throw createHttpError(404, "Instrument not found");
    }
    targetItem.instrumentId = instrument._id;
  }

  if (payload.status !== undefined) {
    if (!["owned", "rental"].includes(payload.status)) {
      throw createHttpError(400, "Invalid ownership status");
    }
    targetItem.status = payload.status;
  }

  const rawInstallDate =
    payload.installDate !== undefined
      ? payload.installDate
      : payload.installationDate;
  if (rawInstallDate !== undefined) {
    targetItem.installDate = normalizeDateInput(rawInstallDate);
  }

  const rawWarrantyDate =
    payload.warrantyExpiresAt !== undefined
      ? payload.warrantyExpiresAt
      : payload.warrantyExpiry;
  if (rawWarrantyDate !== undefined) {
    targetItem.warrantyExpiresAt = normalizeDateInput(rawWarrantyDate);
  }

  if (
    targetItem.installDate &&
    targetItem.warrantyExpiresAt &&
    String(targetItem.warrantyExpiresAt) < String(targetItem.installDate)
  ) {
    throw createHttpError(
      400,
      "Warranty expiry cannot be earlier than installation date",
    );
  }

  if (typeof payload.isActive === "boolean") {
    targetItem.isActive = payload.isActive;
  }

  await customer.save();

  const updated = await Customer.findById(customerId)
    .populate("instruments.instrumentId", "name brand category")
    .lean();

  return (
    updated.instruments.find(
      (item) => String(item._id) === String(customerInstrumentId),
    ) ?? null
  );
}