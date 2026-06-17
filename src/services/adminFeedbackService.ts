import apiClient from '@/utils/apiClient';
import { Page } from '@/types';
import { ReviewDto } from './reviewService';
import { ImprovementDto } from './improvementService';

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ImprovementStatus = 'PENDING' | 'UNDER_REVIEW' | 'IMPLEMENTED' | 'REJECTED';

export interface FeedbackStats {
    pendingReviews: number;
    approvedReviews: number;
    rejectedReviews: number;
    totalReviews: number;
    pendingImprovements: number;
    totalImprovements: number;
}

export const adminFeedbackService = {
    /**
     * SCALE-4: paginated reviews with optional status filter.
     */
    async getAllReviews(status?: ReviewStatus, page = 0, size = 20): Promise<Page<ReviewDto>> {
        const response = await apiClient.get<Page<ReviewDto>>('/api/admin/feedback/reviews', {
            params: { status, page, size }
        });
        return response.data;
    },

    /**
     * Cheap COUNT-based feedback totals for the summary cards.
     */
    async getStats(): Promise<FeedbackStats> {
        const response = await apiClient.get<FeedbackStats>('/api/admin/feedback/stats');
        return response.data;
    },

    /**
     * Approve a review
     */
    async approveReview(id: number): Promise<ReviewDto> {
        const response = await apiClient.put<ReviewDto>(`/api/admin/feedback/reviews/${id}/approve`);
        return response.data;
    },

    /**
     * Reject a review
     */
    async rejectReview(id: number): Promise<ReviewDto> {
        const response = await apiClient.put<ReviewDto>(`/api/admin/feedback/reviews/${id}/reject`);
        return response.data;
    },

    /**
     * Get all improvements with optional status filter
     */
    async getAllImprovements(status?: ImprovementStatus, page = 0, size = 20): Promise<Page<ImprovementDto>> {
        const response = await apiClient.get<Page<ImprovementDto>>('/api/admin/feedback/improvements', {
            params: { status, page, size }
        });
        return response.data;
    },

    /**
     * Update improvement status with admin notes
     */
    async updateImprovementStatus(
        id: number,
        status: ImprovementStatus,
        adminNotes?: string
    ): Promise<ImprovementDto> {
        const response = await apiClient.put<ImprovementDto>(`/api/admin/feedback/improvements/${id}/status`, {
            status,
            adminNotes
        });
        return response.data;
    },

    /**
     * Delete an improvement
     */
    async deleteImprovement(id: number): Promise<void> {
        await apiClient.delete(`/api/admin/feedback/improvements/${id}`);
    },
};
