import mongoose from "mongoose";

import { ServiceRecord } from "../models/serviceRecord.js";
import { Customer } from "../models/customer.js";
import { Instrument } from "../models/instrument.js";
import  User  from "../models/user.js";

import { generateServiceCode } from "../utils/generateServiceCode.js";

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function populateServiceRecordQuery(query) {
  return query
    .populate("customerId", "name code phone city address contactPerson instruments")
    .populate("instrumentId", "name brand category model")
    .populate("engineerIds", "name email role")
    .populate("createdBy", "name email");
}

function formatServiceRecordDetail(doc) {
  if (!doc) return null;

  const customer =
    doc.customerId && typeof doc.customerId === "object"
      ? doc.customerId
      : null;

  const instrument =
    doc.instrumentId && typeof doc.instrumentId === "object"
      ? doc.instrumentId
      : null;

  const engineers = Array.isArray(doc.engineerIds)
    ? doc.engineerIds.filter(
        (engineer) =>
          engineer && typeof engineer === "object",
      )
    : [];

  const assignedInstrument = customer?.instruments?.find(
    (item) => {
      const assignedId =
        item.instrumentId?._id?.toString() ??
        item.instrumentId?.toString();

      return assignedId === instrument?._id?.toString();
    },
  );

  const plain = doc.toObject
    ? doc.toObject()
    : { ...doc };

  return {
    ...plain,

    customerName: customer?.name ?? null,
    customerCode: customer?.code ?? null,
    customerPhone: customer?.phone ?? null,
    customerAddress: customer?.address ?? null,
    customerContactPerson: customer?.contactPerson ?? null,

    instrumentName: instrument?.name ?? null,
    instrumentBrand: instrument?.brand ?? null,
    instrumentModel: instrument?.model ?? null,

    serialNo: assignedInstrument?.serialNo ?? null,

    engineerNames: engineers
      .map((engineer) => engineer.name)
      .filter(Boolean),

    firstEngineer: engineers[0] ?? null,

    createdByName: doc.createdBy?.name ?? null,
  };
}

async function validateCustomerInstrument(customerId, instrumentId) {
  const [customer, instrument] = await Promise.all([
    Customer.findOne({
      _id: customerId,
      instruments: {
        $elemMatch: {
          instrumentId,
          isActive: { $ne: false },
        },
      },
    }).select("_id"),

    Instrument.exists({
      _id: instrumentId,
    }),
  ]);

  if (!customer) {
    throw createHttpError(
      400,
      "This instrument is not assigned to the selected customer",
    );
  }

  if (!instrument) {
    throw createHttpError(404, "Instrument not found");
  }
}

async function validateEngineers(engineerIds = []) {
  const uniqueIds = [
    ...new Set(engineerIds.map(String)),
  ];

  if (uniqueIds.length === 0) return;

  const engineers = await User.find({
    _id: { $in: uniqueIds },
    role: "engineer",
  }).select("_id");

  if (engineers.length !== uniqueIds.length) {
    throw createHttpError(
      400,
      "One or more selected engineers are invalid",
    );
  }
}

function validateCombinedServiceTimes(startTime, endTime, status) {
  if (
    startTime &&
    endTime &&
    new Date(endTime) < new Date(startTime)
  ) {
    throw createHttpError(
      400,
      "End time cannot be before start time",
    );
  }

  if (status === "completed" && !endTime) {
    throw createHttpError(
      400,
      "End time is required when service is completed",
    );
  }
}

export async function createServiceRecord(payload, userId) {
  if (!userId) {
    throw createHttpError(401, "Unauthorized user");
  }

  await validateCustomerInstrument(
    payload.customerId,
    payload.instrumentId,
  );

  await validateEngineers(payload.engineerIds ?? []);

  validateCombinedServiceTimes(
    payload.startTime,
    payload.endTime,
    payload.status ?? "in_progress",
  );

  const serviceCode = await generateServiceCode(
    payload.startTime,
  );

  const created = await ServiceRecord.create({
    serviceCode,

    customerId: payload.customerId,
    instrumentId: payload.instrumentId,
    createdBy: userId,

    engineerIds: payload.engineerIds ?? [],

    serviceType: payload.serviceType ?? "maintenance",
    status: payload.status ?? "in_progress",

    startTime: payload.startTime,
    endTime: payload.endTime ?? null,

    complain: payload.complain,
    actionTaken: payload.actionTaken,
    recommendation: payload.recommendation ?? "",

    partsReplaced: payload.partsReplaced ?? [],
  });

  const populated = await populateServiceRecordQuery(
    ServiceRecord.findById(created._id),
  ).lean();

  return formatServiceRecordDetail(populated);
}

export async function listServiceRecords({
  customerId,
  instrumentId,
  engineerId,
  serviceType,
  status,
  search,
  cursor,
  limit = 20,
}) {
  const safeLimit = Math.min(
    Math.max(Number(limit) || 20, 1),
    100,
  );

  const filter = {};

  if (customerId) filter.customerId = customerId;
  if (instrumentId) filter.instrumentId = instrumentId;
  if (engineerId) filter.engineerIds = engineerId;
  if (serviceType) filter.serviceType = serviceType;
  if (status) filter.status = status;

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");

    filter.$or = [
      { serviceCode: regex },
      { complain: regex },
      { actionTaken: regex },
      { recommendation: regex },
      { "partsReplaced.partName": regex },
    ];
  }

  if (cursor) {
    if (!mongoose.Types.ObjectId.isValid(cursor)) {
      throw createHttpError(400, "Invalid cursor");
    }

    filter._id = {
      $lt: new mongoose.Types.ObjectId(cursor),
    };
  }

  const docs = await populateServiceRecordQuery(
    ServiceRecord.find(filter)
      .sort({ _id: -1 })
      .limit(safeLimit + 1),
  ).lean();

  const hasMore = docs.length > safeLimit;

  const sliced = hasMore
    ? docs.slice(0, safeLimit)
    : docs;

  const nextCursor =
    hasMore && sliced.length
      ? String(sliced[sliced.length - 1]._id)
      : null;

  return {
    items: sliced.map(formatServiceRecordDetail),

    pagination: {
      limit: safeLimit,
      hasMore,
      nextCursor,
    },
  };
}

export async function getServiceRecordById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid service record ID");
  }

  const doc = await populateServiceRecordQuery(
    ServiceRecord.findById(id),
  ).lean();

  if (!doc) {
    throw createHttpError(404, "Service record not found");
  }

  return formatServiceRecordDetail(doc);
}

export async function getServiceRecordByCode(serviceCode) {
  const doc = await populateServiceRecordQuery(
    ServiceRecord.findOne({ serviceCode }),
  ).lean();

  if (!doc) {
    throw createHttpError(404, "Service record not found");
  }

  return formatServiceRecordDetail(doc);
}

export async function updateServiceRecordById(id, payload) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid service record ID");
  }

  const current = await ServiceRecord.findById(id);

  if (!current) {
    throw createHttpError(404, "Service record not found");
  }

  const nextCustomerId =
    payload.customerId ?? current.customerId;

  const nextInstrumentId =
    payload.instrumentId ?? current.instrumentId;

  const nextEngineerIds =
    payload.engineerIds ?? current.engineerIds;

  const nextStartTime =
    payload.startTime ?? current.startTime;

  const nextEndTime =
    Object.hasOwn(payload, "endTime")
      ? payload.endTime
      : current.endTime;

  const nextStatus =
    payload.status ?? current.status;

  await validateCustomerInstrument(
    nextCustomerId,
    nextInstrumentId,
  );

  await validateEngineers(nextEngineerIds);

  validateCombinedServiceTimes(
    nextStartTime,
    nextEndTime,
    nextStatus,
  );

  const updateData = { ...payload };

  const updated = await populateServiceRecordQuery(
    ServiceRecord.findByIdAndUpdate(
      id,
      updateData,
      {
        new: true,
        runValidators: true,
      },
    ),
  ).lean();

  if (!updated) {
    throw createHttpError(404, "Service record not found");
  }

  return formatServiceRecordDetail(updated);
}

export async function deleteServiceRecordById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, "Invalid service record ID");
  }

  const deleted = await ServiceRecord.findByIdAndDelete(id);

  if (!deleted) {
    throw createHttpError(404, "Service record not found");
  }

  return deleted;
}