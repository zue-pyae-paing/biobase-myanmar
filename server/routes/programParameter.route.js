import { Router } from "express";
import  programParameterController  from "../controllers/programParameter.controller.js";
import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";
const router = Router();

router.use(authMiddleware);

router.post("/", allowRoles("admin"), programParameterController.create);
router.get("/", programParameterController.getAll);
router.get("/lot/:lotNumberId", programParameterController.getByLotId);
router.get("/:id", programParameterController.getById);
router.patch("/:id", allowRoles("admin"), programParameterController.update);
router.delete("/:id", allowRoles("admin"), programParameterController.remove);

export default router;
