import { meetingRecordService } from "../services/meetingRecord.service.js";

export const listMeetingRecords = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const data = await meetingRecordService.listMeetingRecords(
      req.query,
      userId,
    );

    res.json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const getMeetingRecordById = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const record = await meetingRecordService.getMeetingRecordById(
      req.params.id,
      userId,
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Meeting record not found.",
      });
    }

    res.json({
      success: true,
      data: record,
    });
  } catch (err) {
    next(err);
  }
};

export const createMeetingRecord = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const record = await meetingRecordService.createMeetingRecord(
      req.body,
      userId,
    );

    res.status(201).json({
      success: true,
      data: record,
    });
  } catch (err) {
    next(err);
  }
};

export const updateMeetingRecord = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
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

    res.json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
};

export const deleteMeetingRecord = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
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

    res.json({
      success: true,
      message: "Meeting record deleted successfully.",
    });
  } catch (err) {
    next(err);
  }
};

export const toggleTodoItem = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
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

    res.json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
};


export const exportMonthlyPdf = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    await meetingRecordService.streamMonthlyPdf(
      req.query,
      res,
      userId,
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

    next(error);
  }
};
