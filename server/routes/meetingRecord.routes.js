
import express from "express";
import {
  listMeetingRecords,
  getMeetingRecordById,
  createMeetingRecord,
  updateMeetingRecord,
  deleteMeetingRecord,
  toggleTodoItem,
  exportMonthlyPdf,
} from "../controllers/meetingRecord.controller.js";

import validate from "../middleware/validateMiddleware.js";
import {
  createMeetingRecordSchema,
  updateMeetingRecordSchema,
  recordIdParamsSchema,
  toggleTodoParamsSchema,
} from "../validations/meetingRecord.validation.js";

import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";

const router = express.Router();

router.use(authMiddleware);

// View meeting records: admin, staff, engineer
router.get(
  "/",
  allowRoles("admin", "staff", "engineer"),
  listMeetingRecords,
);

// Export monthly PDF: admin, staff, engineer
router.get(
  "/export/pdf",
  allowRoles("admin", "staff", "engineer"),
  exportMonthlyPdf,
);

// View meeting record detail
router.get(
  "/:id",
  allowRoles("admin", "staff", "engineer"),
  validate({ params: recordIdParamsSchema }),
  getMeetingRecordById,
);

// Create: admin, staff only
router.post(
  "/",
  allowRoles("admin", "staff"),
  validate({ body: createMeetingRecordSchema }),
  createMeetingRecord,
);

// Edit: admin, staff only
router.patch(
  "/:id",
  allowRoles("admin", "staff"),
  validate({ params: recordIdParamsSchema, body: updateMeetingRecordSchema }),
  updateMeetingRecord,
);

// Delete: admin, staff only
router.delete(
  "/:id",
  allowRoles("admin", "staff"),
  validate({ params: recordIdParamsSchema }),
  deleteMeetingRecord,
);

// Toggle todo: admin, staff, engineer
router.patch(
  "/:id/todos/:todoId/toggle",
  allowRoles("admin", "staff", "engineer"),
  validate({ params: toggleTodoParamsSchema }),
  toggleTodoItem,
);

export default router;
