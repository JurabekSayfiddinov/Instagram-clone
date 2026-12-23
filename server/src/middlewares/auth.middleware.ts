import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/app-error.js";

export const authMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = req.cookies?.instagram_token;

  if (!token) {
    res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
    return;
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    next(new AppError(500, "JWT_SECRET is not configured"));
    return;
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === "string" ||
      typeof decoded.userId !== "string"
    ) {
      throw new Error("Invalid token payload");
    }

    req.userId = decoded.userId;

    next();
  } catch {
    res.status(401).json({
      status: "error",
      message: "Invalid or expired token",
    });
  }
};