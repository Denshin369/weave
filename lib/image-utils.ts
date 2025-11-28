/**
 * Image utility functions for processing and validating images
 */

// Maximum file size: 4MB (Gemini API limit is typically 10MB, but we use 4MB for safety)
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const MAX_WIDTH = 1920;
const MAX_HEIGHT = 1920;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Convert a File object to Base64 string
 */
export async function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = reader.result as string;
            // Remove data URL prefix (e.g., "data:image/png;base64,")
            const base64Data = base64.split(',')[1];
            resolve(base64Data);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * Validate image file
 */
export function validateImage(file: File): { valid: boolean; error?: string } {
    // Check file type
    if (!ALLOWED_TYPES.includes(file.type)) {
        return {
            valid: false,
            error: `サポートされていない画像形式です。JPEG、PNG、WebP、GIFのみ対応しています。`,
        };
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
        return {
            valid: false,
            error: `画像サイズが大きすぎます。4MB以下にしてください。（現在: ${(file.size / 1024 / 1024).toFixed(2)}MB）`,
        };
    }

    return { valid: true };
}

/**
 * Resize image if it exceeds maximum dimensions
 */
export async function resizeImage(
    file: File,
    maxWidth: number = MAX_WIDTH,
    maxHeight: number = MAX_HEIGHT
): Promise<File> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
            reject(new Error('Canvas context not available'));
            return;
        }

        img.onload = () => {
            let { width, height } = img;

            // Calculate new dimensions while maintaining aspect ratio
            if (width > maxWidth || height > maxHeight) {
                const ratio = Math.min(maxWidth / width, maxHeight / height);
                width = width * ratio;
                height = height * ratio;
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        reject(new Error('Failed to create blob'));
                        return;
                    }
                    const resizedFile = new File([blob], file.name, {
                        type: file.type,
                        lastModified: Date.now(),
                    });
                    resolve(resizedFile);
                },
                file.type,
                0.9
            );
        };

        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

/**
 * Compress image to reduce file size
 */
export async function compressImage(file: File, quality: number = 0.8): Promise<File> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
            reject(new Error('Canvas context not available'));
            return;
        }

        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);

            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        reject(new Error('Failed to create blob'));
                        return;
                    }
                    const compressedFile = new File([blob], file.name, {
                        type: 'image/jpeg', // Convert to JPEG for better compression
                        lastModified: Date.now(),
                    });
                    resolve(compressedFile);
                },
                'image/jpeg',
                quality
            );
        };

        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

/**
 * Process image: validate, resize if needed, and convert to base64
 */
export async function processImage(file: File): Promise<{ success: boolean; data?: string; error?: string }> {
    try {
        // Validate
        const validation = validateImage(file);
        if (!validation.valid) {
            return { success: false, error: validation.error };
        }

        // Resize if needed
        let processedFile = file;
        const img = new Image();
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = URL.createObjectURL(file);
        });

        if (img.width > MAX_WIDTH || img.height > MAX_HEIGHT) {
            processedFile = await resizeImage(file);
        }

        // Compress if still too large
        if (processedFile.size > MAX_FILE_SIZE) {
            processedFile = await compressImage(processedFile, 0.7);
        }

        // Convert to base64
        const base64 = await fileToBase64(processedFile);
        return { success: true, data: base64 };
    } catch (error) {
        console.error('Error processing image:', error);
        return { success: false, error: '画像の処理中にエラーが発生しました。' };
    }
}

/**
 * Get image MIME type from base64 string
 */
export function getMimeType(file: File): string {
    return file.type;
}

/**
 * Create a preview URL for an image file
 */
export function createPreviewUrl(file: File): string {
    return URL.createObjectURL(file);
}

/**
 * Revoke a preview URL to free up memory
 */
export function revokePreviewUrl(url: string): void {
    URL.revokeObjectURL(url);
}
