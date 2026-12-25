import { cloudinary } from "../config/cloudinary.js";
import { AppError } from "../utils/app-error.js";

export const uploadMedia = (buffer: Buffer, folder = "instagram-clone/posts") => {
  return new Promise<{ imageUrl: string; imagePublicId: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: "image" },
        (error, result) => {
          if (error || !result) {
            reject(new AppError(502, "Image upload failed"));
            return;
          }

          resolve({
            imageUrl: result.secure_url,
            imagePublicId: result.public_id,
          });
        }
      );

      stream.end(buffer);
    }
  );
};

export const removeMedia = async (publicId: string) => {
  try {
    const response = await cloudinary.uploader.destroy(publicId, {
      invalidate: true,
    });

    return response.result === "ok" || response.result === "not found";
  } catch {
    console.error(`Media cleanup failed: ${publicId}`);
    return false;
  }
};
