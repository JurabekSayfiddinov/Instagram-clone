import { Router } from "express";
import {
  getHealth,
  getDatabaseHealth,
} from "../controllers/health.controller.js";

const router = Router();

router.get("/health", getHealth);
router.get("/health/db", getDatabaseHealth);

export default router;
