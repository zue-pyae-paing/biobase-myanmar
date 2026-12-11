
import { meetingRecordService } from "../services/meetingRecord.service.js";

// ============================================
// LIST MEETING RECORDS
// ============================================

export const listMeetingRecords = async (req, res, next) => {
  try {
    const data = await meetingRecordService.listMeetingRecords(
      req.query,
    );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// ============================================
// GET MEETING RECORD BY ID
// ALL USERS CAN VIEW
// ============================================

export const getMeetingRecordById = async (req, res, next) => {
  try {
    const record = await meetingRecordService.getMeetingRecordById(
      req.params.id,
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Meeting record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: record,
    });
  } catch (error) {
    return next(error);
  }
};

// ============================================
// CREATE MEETING RECORD
// ============================================

export const createMeetingRecord = async (req, res, next) => {
  try {
    const userId = req.user?._id ?? req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const record = await meetingRecordService.createMeetingRecord(
      req.body,
      userId,
    );

    return res.status(201).json({
      success: true,
      message: "Meeting record created successfully.",
      data: record,
    });
  } catch (error) {
    return next(error);
  }
};

// ============================================
// UPDATE MEETING RECORD
// CREATOR ONLY
// ============================================

export const updateMeetingRecord = async (req, res, next) => {
  try {
    const userId = req.user?._id ?? req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const updated = await meetingRecordService.updateMeetingRecord(
      req.params.id,
      req.body,
      userId,
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Meeting record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Meeting record updated successfully.",
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
};

// ============================================
// DELETE MEETING RECORD
// CREATOR ONLY
// ============================================

export const deleteMeetingRecord = async (req, res, next) => {
  try {
    const userId = req.user?._id ?? req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const deleted = await meetingRecordService.deleteMeetingRecord(
      req.params.id,
      userId,
    );

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Meeting record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Meeting record deleted successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

// ============================================
// TOGGLE TODO ITEM
// CREATOR ONLY
// ============================================

export const toggleTodoItem = async (req, res, next) => {
  try {
    const userId = req.user?._id ?? req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const updated = await meetingRecordService.toggleTodoItem(
      req.params.id,
      req.params.todoId,
      userId,
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Meeting record or todo item not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
};

// ============================================
// EXPORT MONTHLY PDF
// AUTHENTICATED USERS
// ============================================

export const exportMonthlyPdf = async (req, res, next) => {
  try {
    const userId = req.user?._id ?? req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    await meetingRecordService.streamMonthlyPdf(
      req.query,
      res,
    );
  } catch (error) {
    console.error("PDF EXPORT ERROR:", error);

    if (res.headersSent) {
      return res.destroy(error);
    }

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  }
};
