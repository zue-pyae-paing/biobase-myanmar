import { Router } from "express";

import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";
import getOverviewController from "../controllers/overview.controller.js";

const router = Router();

router.use(authMiddleware);

router.get(
  "/",
  allowRoles("admin", "engineer"),
  getOverviewController
);

export default router;