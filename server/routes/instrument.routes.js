import { Router } from "express";
import * as instrumentController from "../controllers/instrument.controller.js";
import validate from "../middleware/validateMiddleware.js";
import {
  createInstrumentSchema,
  updateInstrumentSchema,
  instrumentIdParamSchema,
  listInstrumentsQuerySchema,
} from "../validations/instrument.validation.js";

import authMiddleware from "../middleware/auth.js";
import allowRoles from '../middleware/allowRoles.js'


const router = Router();

router.use(authMiddleware)

router.post("/",allowRoles("admin"), validate(createInstrumentSchema), instrumentController.createInstrument);
router.get("/", validate(listInstrumentsQuerySchema), instrumentController.listInstruments);
router.get("/:id", validate(instrumentIdParamSchema), instrumentController.getInstrumentById);
router.patch("/:id", allowRoles("admin"),validate(updateInstrumentSchema), instrumentController.updateInstrumentById);
router.delete("/:id",allowRoles("admin"),validate(instrumentIdParamSchema), instrumentController.deleteInstrumentById);

export default router;