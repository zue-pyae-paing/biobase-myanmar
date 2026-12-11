
import PDFDocument from "pdfkit";

import { MeetingRecord } from "../models/meetingRecord.js";
import { renderMonthlyMeetingPdf } from "../templates/meetingRecordPdf.template.js";

// ============================================
// DATE HELPERS
// ============================================

function getMonthRange(monthStr) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthStr || "")) {
    return null;
  }

  const [year, month] = monthStr.split("-").map(Number);

  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

function formatDate(value) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toISOString().slice(0, 10);
}

// ============================================
// FILTER HELPERS
// ============================================

function buildMeetingFilter({ month, date, search }) {
  const filter = {};

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const parsedDate = new Date(`${date}T00:00:00.000Z`);

    if (!Number.isNaN(parsedDate.getTime())) {
      const start = new Date(parsedDate);
      const end = new Date(parsedDate);

      end.setUTCDate(end.getUTCDate() + 1);

      filter.meetingDate = {
        $gte: start,
        $lt: end,
      };
    }
  } else if (month) {
    const range = getMonthRange(month);

    if (range) {
      filter.meetingDate = {
        $gte: range.start,
        $lt: range.end,
      };
    }
  }

  if (typeof search === "string" && search.trim()) {
    const escaped = search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const regex = new RegExp(escaped, "i");

    filter.$or = [
      { title: regex },
      { notes: regex },
      { "todos.text": regex },
    ];
  }

  return filter;
}

// ============================================
// SORT HELPERS
// ============================================

function buildSort({ sortBy, order }) {
  const allowedFields = new Set([
    "meetingDate",
    "createdAt",
    "title",
  ]);

  const sortField = allowedFields.has(sortBy)
    ? sortBy
    : "meetingDate";

  const direction = order === "asc" ? 1 : -1;

  return {
    [sortField]: direction,
    _id: direction,
  };
}

// ============================================
// GROUP HELPERS
// ============================================

function groupByDay(records) {
  const map = new Map();

  for (const record of records) {
    const dayKey = formatDate(record.meetingDate);

    if (!map.has(dayKey)) {
      map.set(dayKey, []);
    }

    map.get(dayKey).push(record);
  }

  return Array.from(map.entries()).map(([date, items]) => ({
    date,
    items,
  }));
}

// ============================================
// GET MEETING RECORD BY ID
// ALL USERS CAN VIEW
// ============================================

async function getMeetingRecordById(recordId) {
  return MeetingRecord.findById(recordId).lean();
}

// ============================================
// LIST MEETING RECORDS
// ALL USERS' RECORDS
// ============================================

async function listMeetingRecords(query) {
  const page = Math.max(
    1,
    parseInt(query.page, 10) || 1,
  );

  const limit = Math.min(
    50,
    Math.max(1, parseInt(query.limit, 10) || 15),
  );

  const skip = (page - 1) * limit;

  const filter = buildMeetingFilter(query);
  const sort = buildSort(query);

  const [items, total] = await Promise.all([
    MeetingRecord.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),

    MeetingRecord.countDocuments(filter),
  ]);

  const hasMore = skip + items.length < total;

  return {
    items,
    days: groupByDay(items),
    pagination: {
      page,
      limit,
      total,
      hasMore,
      nextPage: hasMore ? page + 1 : null,
    },
  };
}

// ============================================
// CREATE MEETING RECORD
// ============================================

async function createMeetingRecord(payload, userId) {
  const todos = Array.isArray(payload.todos)
    ? payload.todos
        .filter(
          (todo) =>
            todo &&
            typeof todo.text === "string" &&
            todo.text.trim(),
        )
        .map((todo) => {
          const completed = Boolean(todo.completed);

          return {
            text: todo.text.trim(),
            completed,
            completedAt: completed ? new Date() : null,
          };
        })
    : [];

  return MeetingRecord.create({
    title: payload.title.trim(),

    notes:
      typeof payload.notes === "string"
        ? payload.notes.trim()
        : "",

    meetingDate: payload.meetingDate
      ? new Date(payload.meetingDate)
      : new Date(),

    todos,
    createdBy: userId,
  });
}

// ============================================
// UPDATE MEETING RECORD
// CREATOR ONLY
// ============================================

async function updateMeetingRecord(recordId, payload, userId) {
  const filter = {
    _id: recordId,
    createdBy: userId,
  };

  const record = await MeetingRecord.findOne(filter);

  if (!record) {
    return null;
  }

  if (payload.title !== undefined) {
    record.title = payload.title.trim();
  }

  if (payload.notes !== undefined) {
    record.notes = payload.notes.trim();
  }

  if (payload.meetingDate !== undefined) {
    record.meetingDate = new Date(payload.meetingDate);
  }

  if (Array.isArray(payload.todos)) {
    record.todos = payload.todos
      .filter(
        (todo) =>
          todo &&
          typeof todo.text === "string" &&
          todo.text.trim(),
      )
      .map((todo) => {
        const existing = todo._id
          ? record.todos.id(todo._id)
          : null;

        const completed = Boolean(todo.completed);

        return {
          ...(todo._id ? { _id: todo._id } : {}),
          text: todo.text.trim(),
          completed,
          completedAt: completed
            ? existing?.completedAt || new Date()
            : null,
        };
      });
  }

  await record.save();

  return record;
}

// ============================================
// DELETE MEETING RECORD
// CREATOR ONLY
// ============================================

async function deleteMeetingRecord(recordId, userId) {
  return MeetingRecord.findOneAndDelete({
    _id: recordId,
    createdBy: userId,
  }).lean();
}

// ============================================
// TOGGLE TODO ITEM
// CREATOR ONLY
// ============================================

async function toggleTodoItem(recordId, todoId, userId) {
  const record = await MeetingRecord.findOne({
    _id: recordId,
    createdBy: userId,
    "todos._id": todoId,
  });

  if (!record) {
    return null;
  }

  const todo = record.todos.id(todoId);

  if (!todo) {
    return null;
  }

  todo.completed = !todo.completed;

  todo.completedAt = todo.completed
    ? new Date()
    : null;

  await record.save();

  return record;
}

// ============================================
// MONTHLY PDF EXPORT
// ALL USERS' RECORDS
// ============================================

async function streamMonthlyPdf(query, res) {
  const month = query.month;
  const range = getMonthRange(month);

  if (!range) {
    const error = new Error(
      "Valid month query is required (e.g. ?month=2026-12).",
    );

    error.statusCode = 400;

    throw error;
  }

  const filter = buildMeetingFilter({
    month,
    search: query.search,
  });

  // No createdBy filter:
  // Include records created by all users.

  const records = await MeetingRecord.find(filter)
    .sort({
      meetingDate: 1,
      createdAt: 1,
    })
    .lean();

  const doc = new PDFDocument({
    size: "A4",
    margins: {
      top: 125,
      bottom: 55,
      left: 45,
      right: 45,
    },
    bufferPages: true,
    info: {
      Title: `Monthly Meeting Records - ${month}`,
      Author: "Bio Base Myanmar",
      Subject: "Monthly Meeting Records",
    },
  });

  doc.on("error", (error) => {
    console.error("PDF DOCUMENT ERROR:", error);

    if (!res.destroyed) {
      res.destroy(error);
    }
  });

  res.status(200);

  res.setHeader(
    "Content-Type",
    "application/pdf",
  );

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="biobase-meeting-records-${month}.pdf"`,
  );

  res.setHeader(
    "Cache-Control",
    "no-store",
  );

  doc.pipe(res);

  renderMonthlyMeetingPdf(doc, {
    month,
    records,
  });

  doc.end();
}

// ============================================
// SERVICE EXPORTS
// ============================================

export const meetingRecordService = {
  getMeetingRecordById,
  listMeetingRecords,
  createMeetingRecord,
  updateMeetingRecord,
  deleteMeetingRecord,
  toggleTodoItem,
  streamMonthlyPdf,
};
