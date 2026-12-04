import express from "express";
import reagentQCController from "../controllers/reagentQC.controller.js";
import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";
import validate from "../middleware/validateMiddleware.js";
import {
  getAllReagentQCSchema,
  getReagentQCByIdSchema,
  createReagentQCSchema,
  updateReagentQCSchema,
  deleteReagentQCSchema,
} from "../validations/reagentQC.validator.js";
import {exportQcHtmlPdf} from "../controllers/qc-pdf.controller.js";
const router = express.Router();

router.use(authMiddleware);
router.use(allowRoles("admin", "engineer"));

router.get("/export-pdf/:qcRecordId",exportQcHtmlPdf);

router.get(
  "/",
  validate(getAllReagentQCSchema),
  reagentQCController.getAllReagentQC,
);

router.post(
  "/",
  validate(createReagentQCSchema),
  reagentQCController.createReagentQC,
);

router.get(
  "/:qcId",
  validate(getReagentQCByIdSchema),
  reagentQCController.getReagentQCById,
);

router.patch(
  "/:qcId",
  validate(updateReagentQCSchema),
  reagentQCController.updateReagentQC,
);

router.delete(
  "/:qcId",
  validate(deleteReagentQCSchema),
  reagentQCController.deleteReagentQC,
);

export default router;
