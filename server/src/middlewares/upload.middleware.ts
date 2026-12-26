import type { Request, Response, NextFunction } from "express";
import multer from "multer";
import { AppError } from "../utils/app-error.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const isAllowedImage = (buffer: Buffer) => {
  const isJpeg = buffer.toString("hex", 0, 3) === "ffd8ff";
  const isPng = buffer.toString("hex", 0, 8) === "89504e470d0a1a0a";
  const isWebp =
    buffer.toString("latin1", 0, 4) === "RIFF" &&
    buffer.toString("latin1", 8, 12) === "WEBP";

  return isJpeg || isPng || isWebp;
};

const validateUpload = (field: "image" | "avatar") => (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  upload.single(field)(req, res, (error: unknown) => {
    if (
      error instanceof multer.MulterError &&
      error.code === "LIMIT_FILE_SIZE"
    ) {
      next(new AppError(413, "Image must not exceed 5 MiB"));
      return;
    }

    if (error) {
      next(new AppError(400, "Send exactly one image"));
      return;
    }

    if (!req.file) {
      next(new AppError(400, "Image is required"));
      return;
    }

    if (!isAllowedImage(req.file.buffer)) {
      next(new AppError(415, "Only JPEG, PNG and WEBP are allowed"));
      return;
    }

    next();
  });
};

export const uploadImage = validateUpload("image");
export const uploadAvatar = validateUpload("avatar");

const reelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
});

export const uploadReel = (req: Request, res: Response, next: NextFunction) => {
  reelUpload.single("video")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(413, "Video must not exceed 20 MiB"));
    }
    if (error || !req.file) return next(new AppError(400, "Send exactly one video"));
    if (req.file.mimetype !== "video/mp4" || req.file.buffer.toString("ascii", 4, 8) !== "ftyp") {
      return next(new AppError(415, "Only MP4 video is allowed"));
    }
    next();
  });
};

const voiceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

/** Voice message: audio recorded in the browser (webm/ogg/mp4), max 5 MiB. */
export const uploadVoice = (req: Request, res: Response, next: NextFunction) => {
  voiceUpload.single("audio")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(413, "Voice message is too long"));
    }
    if (error || !req.file) return next(new AppError(400, "Send exactly one audio file"));
    if (!/^(audio\/|video\/webm|video\/mp4)/.test(req.file.mimetype)) {
      return next(new AppError(415, "Only audio is allowed"));
    }
    next();
  });
};
