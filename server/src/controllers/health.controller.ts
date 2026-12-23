import type { Request, Response } from "express";
import { prisma } from "../config/prisma.js";

export const getHealth = (_req: Request, res: Response) => {
  res.status(200).json({
    status: "success",
    message: "Instagram API is running!",
  });
};

export const getDatabaseHealth = async (
  _req: Request,
  res: Response
) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "success",
      message: "PostgreSQL connected!",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      message: "Database connection failed",
    });
  }
};
