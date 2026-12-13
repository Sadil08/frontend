/**
 * Image Compression Utility
 * Compresses images client-side before upload to reduce API costs and improve performance
 */

export interface CompressionOptions {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    format?: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface CompressionResult {
    file: File;
    originalSize: number;
    compressedSize: number;
    compressionRatio: number;
}

const DEFAULT_OPTIONS: CompressionOptions = {
    maxWidth: 1920,
    maxHeight: 1920,
    quality: 0.85,
    format: 'image/jpeg'
};

/**
 * Compresses an image file
 * @param file - The image file to compress
 * @param options - Compression options
 * @returns Promise with compressed file and compression stats
 */
export async function compressImage(
    file: File,
    options: CompressionOptions = {}
): Promise<CompressionResult> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const originalSize = file.size;

    // Decode from the file itself (createImageBitmap, else an object URL) instead of a base64 data URL:
    // a 12 MP photo as a data URL costs several extra copies of memory, which crashes iOS Safari in batches.
    const source = await decode(file);
    try {
        let { width, height } = source;
        if (width > opts.maxWidth! || height > opts.maxHeight!) {
            const ratio = Math.min(opts.maxWidth! / width, opts.maxHeight! / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Failed to get canvas context');
        if (opts.format === 'image/jpeg') {
            // JPEG has no alpha: transparent pixels would turn black
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, width, height);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source.image, 0, 0, width, height);

        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, opts.format, opts.quality));
        if (!blob) throw new Error('Compression failed');
        const compressedFile = new File([blob], file.name, { type: opts.format, lastModified: Date.now() });
        return {
            file: compressedFile,
            originalSize,
            compressedSize: blob.size,
            compressionRatio: calculateCompressionRatio(originalSize, blob.size)
        };
    } finally {
        source.release();
    }
}

interface Decoded {
    image: CanvasImageSource;
    width: number;
    height: number;
    release: () => void;
}

async function decode(file: File): Promise<Decoded> {
    if (typeof createImageBitmap === 'function') {
        try {
            const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
            return { image: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close?.() };
        } catch {
            /* fall through to the <img> path */
        }
    }
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Failed to load image'));
            el.src = url;
        });
        return { image: img, width: img.width, height: img.height, release: () => URL.revokeObjectURL(url) };
    } catch (e) {
        URL.revokeObjectURL(url);
        throw e;
    }
}

/**
 * Calculate compression ratio as percentage
 */
export function calculateCompressionRatio(
    originalSize: number,
    compressedSize: number
): number {
    return Math.round((1 - compressedSize / originalSize) * 100);
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Predefined compression presets for different use cases
 */
export const COMPRESSION_PRESETS = {
    // For printed questions (high quality needed)
    QUESTION: {
        maxWidth: 2048,
        maxHeight: 2048,
        quality: 0.90,
        format: 'image/jpeg' as const
    },

    // For handwritten answers (balanced quality/size)
    ANSWER: {
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.85,
        format: 'image/jpeg' as const
    },

    // For diagrams/sketches (preserve line clarity)
    DIAGRAM: {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.80,
        format: 'image/png' as const
    },

    // For model answers
    MODEL_ANSWER: {
        maxWidth: 2048,
        maxHeight: 2048,
        quality: 0.88,
        format: 'image/jpeg' as const
    }
} as const;

/**
 * Shrinks a photo before upload. Never blocks the upload: a file that is not an image, cannot be
 * decoded here (some phone formats), or would not get smaller is sent as it is.
 */
export async function shrinkForUpload(
    file: File,
    options: CompressionOptions,
    compress: typeof compressImage = compressImage
): Promise<File> {
    if (!file.type.startsWith('image/')) return file;
    try {
        const { file: smaller } = await compress(file, options);
        return smaller.size < file.size ? smaller : file;
    } catch {
        return file;
    }
}
