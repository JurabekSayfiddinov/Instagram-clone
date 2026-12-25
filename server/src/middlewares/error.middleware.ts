import type { ErrorRequestHandler } from "express";
import { AppError } from "../utils/app-error.js";
import { Prisma } from "../generated/prisma/client.js";

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  next
) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      status: "error",
      message: error.message,
    });

    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P1001", "P1017", "P2024"].includes(error.code)) {
    res.status(503).json({ status: "error", message: "Database connection temporarily unavailable" });
    return;
  }

  console.error(error);

  res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
};
