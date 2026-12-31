export type JobType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'REMOTE'
  | 'INTERNSHIP'
  | 'CONTRACT'
  | 'FREELANCE';

export interface JobAuthor {
  userId: number;
  username: string;
  nickname?: string | null;
  profile?: string | null;
  verified?: boolean;
}

export interface JobPostItem {
  id: number;
  title: string;
  companyName: string;
  companyLogo?: string | null;
  jobType: JobType;
  location: string;
  salary?: string | null;
  experience?: string | null;
  description: string;
  requirements?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  contactLink?: string | null;
  deadline?: string | null;
  author: JobAuthor;
  createdAt: string;
  updatedAt?: string;
}

export interface JobPostPage {
  content: JobPostItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  last: boolean;
}

export interface JobPostPayload {
  title: string;
  companyName: string;
  jobType: JobType;
  location: string;
  salary?: string;
  experience?: string;
  description: string;
  requirements?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactLink?: string;
  deadline?: string;
  companyLogoFile?: File | null;
  removeLogo?: boolean;
}

export const JOB_TYPE_OPTIONS: { value: JobType; label: string }[] = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'REMOTE', label: 'Remote' },
  { value: 'INTERNSHIP', label: 'Internship' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'FREELANCE', label: 'Freelance' },
];

export const getJobTypeLabel = (jobType: JobType): string =>
  JOB_TYPE_OPTIONS.find((option) => option.value === jobType)?.label ?? 'Full-time';
