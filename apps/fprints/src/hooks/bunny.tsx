import { useMutation } from "@tanstack/react-query";
import type { UseMutationResult } from "@tanstack/react-query";
import imageCompression from "browser-image-compression";

import { useBearStore } from "@/store";
import { supabase, SupabaseEdgeFunctions } from "@/supabase";

/**
 * Configuration constants for image processing
 */
const CONFIG = {
  MAX_SIZE_MB: 10,
  MAX_DIMENSION: 1920,
  INITIAL_QUALITY: 0.8,
  AGGRESSIVE_QUALITY: 0.6,
  OUTPUT_FORMAT: "image/webp",
} as const;

/**
 * Size bracket configuration for compression targets
 */
interface SizeBracket {
  readonly maxSize: number;
  readonly targetSize: number;
}

// Anything larger than the brackets.
const LARGEST_TARGET = 5 * 1024 * 1024;

const SIZE_BRACKETS: readonly SizeBracket[] = [
  { maxSize: 3 * 1024 * 1024, targetSize: 1 * 1024 * 1024 }, // <3MB -> 1MB
  { maxSize: 10 * 1024 * 1024, targetSize: 3 * 1024 * 1024 }, // 3-10MB -> 3MB
  { maxSize: 20 * 1024 * 1024, targetSize: 5 * 1024 * 1024 }, // 10-20MB -> 5MB
  { maxSize: 100 * 1024 * 1024, targetSize: 5 * 1024 * 1024 }, // 7-100MB -> 7MB
];

/**
 * Type definitions for the upload response
 */
interface UploadResponse {
  url: string;
}

/**
 * Converts a file to base64 string
 */
const fileToBase64 = async (file: File): Promise<string> =>
  await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to convert file to base64"));
      }
    };
    reader.onerror = () => {
      reject(reader.error);
    };
    reader.readAsDataURL(file);
  });

/**
 * Custom hook for handling image uploads to Bunny CDN with automatic compression
 *
 * @returns {UseMutationResult} React Query mutation hook for handling uploads
 * @throws {Error} If authentication is missing or upload fails
 */
export const useBunnyUpload = (): UseMutationResult<
  UploadResponse,
  Error,
  File
> => {
  const session = useBearStore((state) => state.session);

  /**
   * Compresses an image file according to size-based rules
   */
  const compressImage = async (file: File): Promise<File> => {
    const targetSize =
      SIZE_BRACKETS.find((b) => file.size <= b.maxSize)?.targetSize ??
      LARGEST_TARGET;

    const compressionOptions = {
      maxSizeMB: targetSize / (1024 * 1024),
      maxWidthOrHeight: CONFIG.MAX_DIMENSION,
      useWebWorker: true,
      fileType: CONFIG.OUTPUT_FORMAT,
      initialQuality: CONFIG.INITIAL_QUALITY,
    };

    try {
      let compressedFile = await imageCompression(file, compressionOptions);

      if (compressedFile.size > targetSize) {
        compressedFile = await imageCompression(file, {
          ...compressionOptions,
          initialQuality: CONFIG.AGGRESSIVE_QUALITY,
        });
      }
      return compressedFile;
    } catch (error) {
      console.warn("Image compression failed:", error);
      return file;
    }
  };

  /**
   * Uploads an image file to Bunny CDN
   */
  const uploadImage = async (file: File): Promise<UploadResponse> => {
    if (!session?.access_token) {
      throw new Error("No authentication token found");
    }

    const compressedFile = await compressImage(file);

    if (compressedFile.size > CONFIG.MAX_SIZE_MB * 1024 * 1024) {
      throw new Error(`File size must be less than ${CONFIG.MAX_SIZE_MB}MB`);
    }

    const base64Data = await fileToBase64(compressedFile);

    const res = await supabase.functions.invoke(
      SupabaseEdgeFunctions.bunnyUpload,
      {
        body: JSON.stringify({ base64Data }),
      }
    );
    if (res.error) {
      throw new Error("Failed to upload image");
    }
    return res.data;
  };

  return useMutation({
    mutationFn: uploadImage,
    onError: (error: Error) => {
      console.error("Upload error:", error.message);
    },
  });
};

export const usePostGetImage = (): UseMutationResult<File, Error, string> => {
  const session = useBearStore((state) => state.session);

  return useMutation({
    mutationFn: async (url: string) => {
      if (!session?.access_token) {
        throw new Error("No authentication token found");
      }
      const res = await supabase.functions.invoke(
        SupabaseEdgeFunctions.getImage,
        {
          body: JSON.stringify({ url }),
        }
      );
      if (res.error) {
        throw new Error("Failed to fetch image");
      }
      // The body arrives as bytes, with the image's type in a header.
      const type = res.response?.headers.get("X-Image-Type") ?? "image/jpeg";
      return new File([res.data], `image.${type.split("/")[1]}`, { type });
    },
  });
};
