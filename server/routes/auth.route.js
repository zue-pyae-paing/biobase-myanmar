import { Router } from "express";
import authController from "../controllers/auth.controller.js";
import validate from "../middleware/validateMiddleware.js";
import { loginSchema, registerSchema } from "../validations/auth.validation.js";

const router = Router();

router.post("/login", validate(loginSchema), authController.login);
router.post("/register", validate(registerSchema), authController.register);
router.get("/me", authController.me);

export default router;
