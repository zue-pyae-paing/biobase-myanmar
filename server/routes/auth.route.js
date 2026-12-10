import express from "express";

import authController from "../controllers/auth.controller.js";

import authMiddleware from "../middleware/auth.js";
import validate from "../middleware/validateMiddleware.js";

import {
  registerSchema,
  loginSchema,
  refreshSchema,
  changePasswordSchema,
} from "../validations/auth.validation.js";

const router = express.Router();

// ----------------------------------------------
// Public Routes
// ----------------------------------------------

router.post(
  "/register",
  validate(registerSchema),
  authController.register,
);

router.post(
  "/login",
  validate(loginSchema),
  authController.login,
);

router.post(
  "/refresh",
  validate(refreshSchema),
  authController.refresh,
);

// ----------------------------------------------
// Protected Routes
// ----------------------------------------------

router.get(
  "/me",
  authMiddleware,
  authController.me,
);

router.post(
  "/logout",
  authMiddleware,
  authController.logout,
);

router.patch(
  "/change-password",
  authMiddleware,
  validate(changePasswordSchema),
  authController.changePassword,
);

export default router;