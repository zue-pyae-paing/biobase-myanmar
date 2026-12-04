import { Router } from "express";

import * as serviceRecordController from "../controllers/serviceRecord.controller.js";

import validate from "../middleware/validateMiddleware.js";
import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";

import {
  createServiceRecordSchema,
  updateServiceRecordSchema,
  serviceRecordIdParamSchema,
  listServiceRecordsQuerySchema,
} from "../validations/serviceRecord.validation.js";

const router = Router();

router.use(authMiddleware);

// Create
router.post(
  "/",
  allowRoles("admin", "engineer"),
  validate(createServiceRecordSchema),
  serviceRecordController.createServiceRecord,
);

// List
router.get(
  "/",
  validate(listServiceRecordsQuerySchema),
  serviceRecordController.listServiceRecords,
);

// Export individual PDF
router.get(
  "/:id/pdf",
  validate(serviceRecordIdParamSchema),
  serviceRecordController.exportServiceRecordPdf,
);

// Detail
router.get(
  "/:id",
  validate(serviceRecordIdParamSchema),
  serviceRecordController.getServiceRecordById,
);

// Update
router.patch(
  "/:id",
  allowRoles("admin", "engineer"),
  validate(updateServiceRecordSchema),
  serviceRecordController.updateServiceRecordById,
);

// Delete
router.delete(
  "/:id",
  allowRoles("admin", "engineer"),
  validate(serviceRecordIdParamSchema),
  serviceRecordController.deleteServiceRecordById,
);

export default router;