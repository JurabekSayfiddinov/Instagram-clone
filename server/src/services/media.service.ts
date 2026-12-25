import { cloudinary } from "../config/cloudinary.js";
import { AppError } from "../utils/app-error.js";

export const uploadMedia = (buffer: Buffer, folder = "instagram-clone/posts", isVideo = false) => {
  return new Promise<{ imageUrl: string; imagePublicId: string; videoUrl?: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: isVideo ? "video" : "image" },
        (error, result) => {
          if (error || !result) {
            reject(new AppError(502, isVideo ? "Video upload failed" : "Image upload failed"));
            return;
          }

          resolve({
            imageUrl: isVideo
              ? cloudinary.url(result.public_id, { secure: true, resource_type: "video", version: result.version, format: "jpg", start_offset: 0 })
              : result.secure_url,
            imagePublicId: result.public_id,
            ...(isVideo ? { videoUrl: result.secure_url } : {}),
          });
        }
      );

      stream.end(buffer);
    }
  );
};

export const removeMedia = async (publicId: string, isVideo = false) => {
  try {
    const response = await cloudinary.uploader.destroy(publicId, {
      invalidate: true,
      resource_type: isVideo ? "video" : "image",
    });

    return response.result === "ok" || response.result === "not found";
  } catch {
    console.error(`Media cleanup failed: ${publicId}`);
    return false;
  }
};
