import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../../lib/axios';
import type { ApiResponse } from '../../../types/api';
import type {
  ListingCondition,
  ListingStatus,
  MarketplaceCategory,
  MarketplaceListing,
  MarketplaceListingPayload,
  MarketplacePage,
  MarketplaceSort,
} from '../types/marketplace';

const buildFormData = (payload: MarketplaceListingPayload): FormData => {
  const formData = new FormData();
  formData.append('title', payload.title.trim());
  formData.append('description', payload.description.trim());
  formData.append('price', payload.price.trim());
  formData.append('currency', payload.currency || 'USD');
  formData.append('category', payload.category);
  formData.append('condition', payload.condition);
  formData.append('location', payload.location.trim());
  formData.append('negotiable', String(payload.negotiable));

  payload.keptImages?.forEach((url) => formData.append('keptImages', url));
  payload.imageFiles?.forEach((file) => formData.append('imageFiles', file));
  if (payload.removeImages) formData.append('removeImages', 'true');

  return formData;
};

export const marketplaceService = {
  getListings: (
    params: {
      page?: number;
      size?: number;
      q?: string;
      category?: MarketplaceCategory | '';
      condition?: ListingCondition | '';
      minPrice?: number;
      maxPrice?: number;
      status?: ListingStatus | '';
      sort?: MarketplaceSort;
    } = {},
  ): Promise<ApiResponse<MarketplacePage>> => {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 12,
    };
    if (params.q?.trim()) query.q = params.q.trim();
    if (params.category) query.category = params.category;
    if (params.condition) query.condition = params.condition;
    if (params.minPrice !== undefined) query.minPrice = params.minPrice;
    if (params.maxPrice !== undefined) query.maxPrice = params.maxPrice;
    if (params.status) query.status = params.status;
    if (params.sort) query.sort = params.sort;
    return apiGet<ApiResponse<MarketplacePage>>('/marketplace', { params: query });
  },

  getMyListings: (
    params: {
      page?: number;
      size?: number;
      status?: ListingStatus | '';
    } = {},
  ): Promise<ApiResponse<MarketplacePage>> => {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 12,
    };
    if (params.status) query.status = params.status;
    return apiGet<ApiResponse<MarketplacePage>>('/marketplace/mine', { params: query });
  },

  getListingById: (id: number): Promise<ApiResponse<MarketplaceListing>> =>
    apiGet<ApiResponse<MarketplaceListing>>(`/marketplace/${id}`),

  createListing: (
    payload: MarketplaceListingPayload,
  ): Promise<ApiResponse<MarketplaceListing>> =>
    apiPost<ApiResponse<MarketplaceListing>>('/marketplace', buildFormData(payload)),

  updateListing: (
    id: number,
    payload: MarketplaceListingPayload,
  ): Promise<ApiResponse<MarketplaceListing>> =>
    apiPut<ApiResponse<MarketplaceListing>>(`/marketplace/${id}`, buildFormData(payload)),

  updateStatus: (
    id: number,
    status: ListingStatus,
  ): Promise<ApiResponse<MarketplaceListing>> =>
    apiPatch<ApiResponse<MarketplaceListing>>(`/marketplace/${id}/status`, null, {
      params: { status },
    }),

  deleteListing: (id: number): Promise<ApiResponse<void>> =>
    apiDelete<ApiResponse<void>>(`/marketplace/${id}`),
};
