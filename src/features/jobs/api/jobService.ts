import { apiDelete, apiGet, apiPost, apiPut } from '../../../lib/axios';
import type { ApiResponse } from '../../../types/api';
import type { JobPostItem, JobPostPage, JobPostPayload, JobType } from '../types/job';

const buildFormData = (payload: JobPostPayload): FormData => {
  const formData = new FormData();
  formData.append('title', payload.title.trim());
  formData.append('companyName', payload.companyName.trim());
  formData.append('jobType', payload.jobType);
  formData.append('location', payload.location.trim());
  formData.append('description', payload.description.trim());

  if (payload.salary?.trim()) formData.append('salary', payload.salary.trim());
  if (payload.experience?.trim()) formData.append('experience', payload.experience.trim());
  if (payload.requirements?.trim()) formData.append('requirements', payload.requirements.trim());
  if (payload.contactEmail?.trim()) formData.append('contactEmail', payload.contactEmail.trim());
  if (payload.contactPhone?.trim()) formData.append('contactPhone', payload.contactPhone.trim());
  if (payload.contactLink?.trim()) formData.append('contactLink', payload.contactLink.trim());
  if (payload.deadline?.trim()) formData.append('deadline', payload.deadline.trim());
  if (payload.companyLogoFile) formData.append('companyLogoFile', payload.companyLogoFile);
  if (payload.removeLogo) formData.append('removeLogo', 'true');

  return formData;
};

export const jobService = {
  getJobs: (
    params: {
      page?: number;
      size?: number;
      q?: string;
      jobType?: JobType | '';
    } = {},
  ): Promise<ApiResponse<JobPostPage>> => {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 12,
    };
    if (params.q?.trim()) query.q = params.q.trim();
    if (params.jobType) query.jobType = params.jobType;
    return apiGet<ApiResponse<JobPostPage>>('/jobs', { params: query });
  },

  getJobById: (id: number): Promise<ApiResponse<JobPostItem>> =>
    apiGet<ApiResponse<JobPostItem>>(`/jobs/${id}`),

  createJob: (payload: JobPostPayload): Promise<ApiResponse<JobPostItem>> =>
    apiPost<ApiResponse<JobPostItem>>('/jobs', buildFormData(payload)),

  updateJob: (id: number, payload: JobPostPayload): Promise<ApiResponse<JobPostItem>> =>
    apiPut<ApiResponse<JobPostItem>>(`/jobs/${id}`, buildFormData(payload)),

  deleteJob: (id: number): Promise<ApiResponse<void>> =>
    apiDelete<ApiResponse<void>>(`/jobs/${id}`),
};
