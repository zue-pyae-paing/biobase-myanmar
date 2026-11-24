import express from "express";
import reagentLotController from "../controllers/reagentLot.controller.js";
import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";

const router = express.Router();

router.use(authMiddleware);
router.use(allowRoles("admin", "engineer"));

router.get("/", reagentLotController.getAllReagentsLots);
router.get("/:lotId", reagentLotController.getReagentLotById);

export default router;