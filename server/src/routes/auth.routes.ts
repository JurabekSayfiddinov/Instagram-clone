import { Router } from "express";
import { getMe } from "../controllers/auth.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import {
  register,
  login,
  logout,
} from "../controllers/auth.controller.js";

import {
  validateRegister,
  validateLogin,
} from "../validators/auth.validator.js";

const router = Router();

router.get("/me", authMiddleware, getMe);
router.post("/register", validateRegister, register);
router.post("/login", validateLogin, login);
router.post("/logout", logout);

export default router;