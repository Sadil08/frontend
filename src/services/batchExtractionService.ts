/**
 * Batch Extraction Service
 * Utility for batch processing multiple images with AI extraction
 * Use this for admin operations like creating papers with multiple questions
 *
 * FE-A3.3: routes through the shared apiClient (auth header, base URL, error handling) with an
 * AbortController timeout, instead of a raw fetch with manual token handling.
 */
import apiClient from '@/utils/apiClient';

/** Large multi-image uploads can be slow; cap the wait so the tab never hangs forever. */
const BATCH_TIMEOUT_MS = 120_000;

export interface BatchExtractionItem {
    id: string;
    file: File;
}

export interface BatchExtractionResult {
    id: string;
    extractedText: string;
    imageUrl: string;
}

export interface BatchExtractionResponse {
    results: BatchExtractionResult[];
    totalProcessed: number;
}

/**
 * Extract text from multiple images in a single API call.
 *
 * @param items Array of {id, file} pairs
 * @param subject Optional subject for specialized extraction
 */
export async function extractBatch(
    items: BatchExtractionItem[],
    subject?: string
): Promise<BatchExtractionResponse> {
    const formData = new FormData();
    items.forEach(item => formData.append('files', item.file));
    formData.append('ids', items.map(item => item.id).join(','));
    if (subject) {
        formData.append('subject', subject);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), BATCH_TIMEOUT_MS);
    try {
        const response = await apiClient.post<BatchExtractionResponse>(
            '/api/questions/extract-batch',
            formData,
            { signal: controller.signal }
        );
        return response.data;
    } finally {
        clearTimeout(timeout);
    }
}

/**
 * Helper to extract text from multiple files with a progress callback.
 */
export async function extractBatchWithProgress(
    files: File[],
    subject?: string,
    onProgress?: (percent: number) => void
): Promise<BatchExtractionResult[]> {
    const items: BatchExtractionItem[] = files.map((file, index) => ({
        id: `q${index + 1}`,
        file,
    }));

    onProgress?.(10);
    const response = await extractBatch(items, subject);
    onProgress?.(100);
    return response.results;
}
