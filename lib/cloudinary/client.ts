const CLOUDINARY_MAX_IMAGE_DIMENSION = 1800;
const CLOUDINARY_WEBP_QUALITY = 0.86;

type LoadedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function loadImageForConversion(file: File): Promise<LoadedImage> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = objectUrl;
    await image.decode();

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function convertImageToWebP(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("শুধু image file upload করা যাবে।");
  }

  // Canvas conversion would flatten animated GIFs into a single frame.
  // Reject them rather than silently losing animation.
  if (file.type.toLowerCase() === "image/gif") {
    throw new Error("Animated GIF support নেই। অনুগ্রহ করে JPG, PNG অথবা WebP ছবি দিন।");
  }

  let loaded: LoadedImage;
  try {
    loaded = await loadImageForConversion(file);
  } catch {
    throw new Error("এই image format পড়া যাচ্ছে না। JPG, PNG অথবা WebP ছবি ব্যবহার করুন।");
  }

  try {
    if (!loaded.width || !loaded.height) {
      throw new Error("Image-এর width বা height পাওয়া যায়নি।");
    }

    const scale = Math.min(
      1,
      CLOUDINARY_MAX_IMAGE_DIMENSION / loaded.width,
      CLOUDINARY_MAX_IMAGE_DIMENSION / loaded.height,
    );
    const width = Math.max(1, Math.round(loaded.width * scale));
    const height = Math.max(1, Math.round(loaded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", { alpha: true });
    if (!context) {
      throw new Error("Image optimize করার জন্য browser canvas চালু করা যায়নি।");
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(loaded.source, 0, 0, width, height);

    const webpBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("WebP image তৈরি করা যায়নি।"));
            return;
          }
          if (blob.type !== "image/webp") {
            reject(new Error("আপনার browser WebP conversion support করছে না। Chrome বা Edge-এর সর্বশেষ version ব্যবহার করুন।"));
            return;
          }
          resolve(blob);
        },
        "image/webp",
        CLOUDINARY_WEBP_QUALITY,
      );
    });

    const originalName = file.name.replace(/\.[^.]+$/, "") || "saree-image";
    return new File([webpBlob], `${originalName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    loaded.cleanup();
  }
}

export async function uploadToCloudinary(file: File): Promise<string> {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim();

  if (!cloudName || !uploadPreset) {
    throw new Error("Cloudinary configuration missing.");
  }

  const optimizedFile = await convertImageToWebP(file);
  const formData = new FormData();
  formData.append("file", optimizedFile, optimizedFile.name);
  formData.append("upload_preset", uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
      cache: "no-store",
    },
  );

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error?.message || "Cloudinary upload failed.";
    if (/format|allowed_formats|not allowed/i.test(message)) {
      throw new Error(`${message} Cloudinary Upload Preset-এর Allowed formats-এ webp যোগ করুন।`);
    }
    throw new Error(message);
  }

  if (!data?.secure_url) {
    throw new Error("Cloudinary upload response-এ image URL পাওয়া যায়নি।");
  }

  if (String(data.format ?? "").toLowerCase() !== "webp") {
    throw new Error("Cloudinary image-টি WebP হিসেবে সংরক্ষণ নিশ্চিত করতে পারেনি। Upload Preset-এর Allowed formats পরীক্ষা করুন।");
  }

  return data.secure_url;
}
