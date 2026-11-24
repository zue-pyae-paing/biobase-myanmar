import express from "express";

import reagentController from "../controllers/reagent.controller.js";
import authMiddleware from "../middleware/auth.js";
import allowRole from "../middleware/allowRoles.js";
import validate from "../middleware/validateMiddleware.js";

import {
  createReagentLotSchema,
  updateReagentLotSchema,
  reagentLotIdParamSchema,
  reagentIdParamSchema,
} from "../validations/reagent-lot.validation.js";

const router = express.Router();

// Require login for all reagent routes
router.use(authMiddleware);

// Reagent routes
router.get(
  "/",
  reagentController.getAllReagents
);

router.post(
  "/",
  allowRole("admin"),
  reagentController.createReagent
);

// Create reagent lot
router.post(
  "/:reagentId/lots",
  allowRole("admin"),
  validate({
    params: reagentIdParamSchema,
    body: createReagentLotSchema,
  }),
  reagentController.createReagentLot
);

// Update reagent lot
router.patch(
  "/lots/:lotId",
  allowRole("admin"),
  validate({
    params: reagentLotIdParamSchema,
    body: updateReagentLotSchema,
  }),
  reagentController.updateReagentLot
);

// Delete reagent lot
router.delete(
  "/lots/:lotId",
  allowRole("admin"),
  validate({
    params: reagentLotIdParamSchema,
  }),
  reagentController.deleteReagentLot
);

// Reagent detail
router.get(
  "/:reagentId",
  validate({
    params: reagentIdParamSchema,
  }),
  reagentController.getReagentById
);

// Update reagent
router.patch(
  "/:reagentId",
  allowRole("admin"),
  validate({
    params: reagentIdParamSchema,
  }),
  reagentController.updateReagent
);

// Delete reagent
router.delete(
  "/:reagentId",
  allowRole("admin"),
  validate({
    params: reagentIdParamSchema,
  }),
  reagentController.deleteReagent
);

export default router;