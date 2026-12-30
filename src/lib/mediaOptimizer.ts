export interface ImageOptimizeOptions {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    /** Skip recompression for files smaller than this (unless resizing is required). */
    skipUnderBytes?: number;
}

const DEFAULT_IMAGE_OPTIONS: Required<ImageOptimizeOptions> = {
    maxWidth: 1920,
    maxHeight: 1920,
    quality: 0.82,
    skipUnderBytes: 150 * 1024,
};

const UNOPTIMIZABLE_IMAGE_TYPES = new Set([
    "image/gif",
    "image/avif",
]);

export const ALLOWED_IMAGE_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
    "video/mp4",
    "video/webm",
    "video/ogg",
    "video/quicktime",
] as const;

export const ALLOWED_IMAGE_ACCEPT = ALLOWED_IMAGE_MIME_TYPES.join(",");

export const MAX_IMAGE_SOURCE_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_PROFILE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_POST_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_STORY_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024;
export const MAX_POST_TOTAL_SIZE_BYTES = 100 * 1024 * 1024;
export const LARGE_VIDEO_WARNING_BYTES = 50 * 1024 * 1024;

const isAllowedVideoFile = (file: File): boolean =>
    (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(file.type);

export const isAllowedImageFile = (file: File): boolean =>
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type);

export const validateImageFile = (
    file: File,
    options: { label?: string; maxSourceBytes?: number } = {},
): string | null => {
    const label = options.label ?? "Image";
    if (!isAllowedImageFile(file)) {
        return `${label} must be a JPEG, PNG, WebP, GIF, or AVIF image.`;
    }
    const maxSourceBytes = options.maxSourceBytes ?? MAX_IMAGE_SOURCE_SIZE_BYTES;
    if (file.size > maxSourceBytes) {
        const maxMegabytes = Math.round(maxSourceBytes / (1024 * 1024));
        return `${label} is too large. Please choose one under ${maxMegabytes} MB.`;
    }
    return null;
};

interface LoadedImage {
    source: CanvasImageSource;
    width: number;
    height: number;
    close?: () => void;
}

const loadImage = async (file: File): Promise<LoadedImage> => {
    if (typeof createImageBitmap === "function") {
        try {
            const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
            return {
                source: bitmap,
                width: bitmap.width,
                height: bitmap.height,
                close: () => bitmap.close(),
            };
        } catch {
            // Fall through to the HTMLImageElement path for older browsers/files.
        }
    }

    const url = URL.createObjectURL(file);
    try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
            const element = new Image();
            element.onload = () => resolve(element);
            element.onerror = () => reject(new Error("Unable to load image."));
            element.src = url;
        });
        return {
            source: image,
            width: image.naturalWidth,
            height: image.naturalHeight,
        };
    } finally {
        URL.revokeObjectURL(url);
    }
};

const canvasToBlob = (
    canvas: HTMLCanvasElement,
    type: string,
    quality: number,
): Promise<Blob> =>
    new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("Unable to encode image."))),
            type,
            quality,
        );
    });

const extensionForMime = (mimeType: string): string => {
    if (mimeType === "image/webp") return "webp";
    if (mimeType === "image/png") return "png";
    if (mimeType === "image/avif") return "avif";
    return "jpg";
};

const renameForMime = (fileName: string, mimeType: string): string => {
    const base = fileName.replace(/\.[^.]+$/, "") || "image";
    return `${base}.${extensionForMime(mimeType)}`;
};

/**
 * Resize and recompress an image in the browser before upload.
 * GIFs and AVIFs are returned untouched.
 */
export const optimizeImage = async (
    file: File,
    options: ImageOptimizeOptions = {},
): Promise<File> => {
    if (
        typeof document === "undefined" ||
        !file.type.startsWith("image/") ||
        UNOPTIMIZABLE_IMAGE_TYPES.has(file.type)
    ) {
        return file;
    }

    const { maxWidth, maxHeight, quality, skipUnderBytes } = {
        ...DEFAULT_IMAGE_OPTIONS,
        ...options,
    };

    let loaded: LoadedImage | null = null;
    try {
        loaded = await loadImage(file);
        if (!loaded.width || !loaded.height) return file;

        const scale = Math.min(1, maxWidth / loaded.width, maxHeight / loaded.height);
        const needsResize = scale < 1;
        if (!needsResize && file.size <= skipUnderBytes) return file;

        const width = Math.max(1, Math.round(loaded.width * scale));
        const height = Math.max(1, Math.round(loaded.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) return file;

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(loaded.source, 0, 0, width, height);

        const prefersAlpha =
            file.type === "image/png" ||
            file.type === "image/webp" ||
            file.type === "image/avif";
        const targetMime = prefersAlpha ? "image/webp" : "image/jpeg";
        const blob = await canvasToBlob(canvas, targetMime, quality);

        // Never make the upload larger or change it when it's already tiny and in-bounds.
        const outputMime = blob.type || targetMime;
        if (!needsResize && blob.size >= file.size) return file;

        return new File([blob], renameForMime(file.name, outputMime), {
            type: outputMime,
            lastModified: Date.now(),
        });
    } catch {
        // Fallback to the original file if the browser cannot decode/encode it.
        return file;
    } finally {
        loaded?.close?.();
    }
};

export const optimizePostImage = (file: File): Promise<File> =>
    optimizeImage(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.82 });

export const optimizeStoryImage = (file: File): Promise<File> =>
    optimizeImage(file, { maxWidth: 1080, maxHeight: 1920, quality: 0.82 });

export const optimizeProfileImage = (file: File): Promise<File> =>
    optimizeImage(file, { maxWidth: 640, maxHeight: 640, quality: 0.85, skipUnderBytes: 80 * 1024 });

export const validateVideoFile = (file: File): string | null => {
    if (!file.type.startsWith("video/")) return null;
    if (!isAllowedVideoFile(file)) {
        return "Please choose an MP4, WebM, OGG, or MOV video.";
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
        return "That video is too large. Please upload a video 100 MB or smaller.";
    }
    return null;
};
