import { Router } from "express";
import authMiddleware from "../middleware/auth.js";
import allowRoles from "../middleware/allowRoles.js";

import userController from "../controllers/user.controller.js";

const router = Router();

router.use(authMiddleware);
router.get("/me", userController.getCurrentUser);
router.patch("/me", userController.updateCurrentUserName);

router.use(allowRoles("admin"));
router.get("/", userController.getAllUsers);
router.get("/:userId", userController.getUserById);
router.post("/:userId/assign-role", userController.assignRoleToUser);
router.patch("/:userId", userController.updateUser);
router.delete("/:userId", userController.deleteUser);

export default router;