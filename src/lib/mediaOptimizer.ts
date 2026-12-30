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
    "image/svg+xml",
    "image/avif",
]);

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
 * GIFs, SVGs, and AVIFs are returned untouched.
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

export const MAX_VIDEO_SIZE_BYTES = 250 * 1024 * 1024;
export const LARGE_VIDEO_WARNING_BYTES = 50 * 1024 * 1024;

export const validateVideoFile = (file: File): string | null => {
    if (!file.type.startsWith("video/")) return null;
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
        return "That video is too large. Please upload a video under 250 MB.";
    }
    return null;
};
