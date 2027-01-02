import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  DollarSign,
  FileText,
  ImagePlus,
  ListChecks,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { JOB_TYPE_OPTIONS, type JobPostItem, type JobType } from '../types/job';
import { jobService } from '../api/jobService';
import { getApiErrorMessage } from '../../../lib/apiError';
import { isEmailLike } from '../../../lib/format';
import { getSafeHttpUrl, getSafePhoneNumber } from '../../../lib/url';
import { ALLOWED_IMAGE_ACCEPT, validateImageFile } from '../../../lib/mediaOptimizer';

interface JobFormModalProps {
  initialJob?: JobPostItem | null;
  onClose: () => void;
  onSaved: (job: JobPostItem) => void;
}

const JobFormModal: React.FC<JobFormModalProps> = ({ initialJob, onClose, onSaved }) => {
  const isEditing = Boolean(initialJob);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initialJob?.title ?? '');
  const [companyName, setCompanyName] = useState(initialJob?.companyName ?? '');
  const [jobType, setJobType] = useState<JobType>(initialJob?.jobType ?? 'FULL_TIME');
  const [location, setLocation] = useState(initialJob?.location ?? '');
  const [salary, setSalary] = useState(initialJob?.salary ?? '');
  const [experience, setExperience] = useState(initialJob?.experience ?? '');
  const [deadline, setDeadline] = useState(initialJob?.deadline ?? '');
  const [description, setDescription] = useState(initialJob?.description ?? '');
  const [requirements, setRequirements] = useState(initialJob?.requirements ?? '');
  const [contactEmail, setContactEmail] = useState(initialJob?.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(initialJob?.contactPhone ?? '');
  const [contactLink, setContactLink] = useState(initialJob?.contactLink ?? '');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(initialJob?.companyLogo ?? null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, submitting]);

  useEffect(() => {
    return () => {
      if (logoPreview && logoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateImageFile(file, {
      label: 'Company logo',
      maxSourceBytes: 5 * 1024 * 1024,
    });
    if (validationError) {
      toast.error(validationError);
      e.target.value = '';
      return;
    }
    if (logoPreview && logoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreview);
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setRemoveLogo(false);
  };

  const handleRemoveLogo = () => {
    if (logoPreview && logoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreview);
    }
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !companyName.trim() || !location.trim() || !description.trim()) {
      toast.error('Please fill in title, company, location, and job description.');
      return;
    }
    if (contactEmail.trim() && !isEmailLike(contactEmail)) {
      toast.error('Please enter a valid contact email address.');
      return;
    }
    if (contactPhone.trim() && !getSafePhoneNumber(contactPhone)) {
      toast.error('Please enter a valid contact phone number.');
      return;
    }
    if (contactLink.trim() && !getSafeHttpUrl(contactLink)) {
      toast.error('Contact link must start with http:// or https://.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title,
        companyName,
        jobType,
        location,
        salary,
        experience,
        deadline,
        description,
        requirements,
        contactEmail,
        contactPhone,
        contactLink,
        companyLogoFile: logoFile,
        removeLogo,
      };
      const response =
        isEditing && initialJob
          ? await jobService.updateJob(initialJob.id, payload)
          : await jobService.createJob(payload);

      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to save job posting.');
      }

      toast.success(isEditing ? 'Job posting updated!' : 'Job posting published!');
      onSaved(response.data);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save job posting.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-form-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:max-h-[90vh] sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Briefcase size={18} />
            </span>
            <div>
              <h2 id="job-form-modal-title" className="text-[16px] font-semibold text-ink">
                {isEditing ? 'Edit Job Posting' : 'Post a Job'}
              </h2>
              <p className="text-xs text-muted">Share an open role with candidates on khsocial.</p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 custom-scrollbar">
          {/* Company Logo Upload */}
          <div className="flex items-center gap-4 rounded-2xl border border-line bg-subtle/60 p-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface">
              {logoPreview ? (
                <img src={logoPreview} alt="Company logo preview" className="h-full w-full object-cover" />
              ) : (
                <Building2 size={24} className="text-muted" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Company Logo</p>
              <p className="text-xs text-muted">Optional · PNG, JPG, WebP up to 5 MB.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ALLOWED_IMAGE_ACCEPT}
                  className="hidden"
                  onChange={handleLogoChange}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-hover"
                >
                  <ImagePlus size={14} />
                  {logoPreview ? 'Change logo' : 'Upload logo'}
                </button>
                {logoPreview && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Title & Company */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Briefcase size={15} className="text-muted" />
                Job Title <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Frontend Developer"
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Building2 size={15} className="text-muted" />
                Company Name <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Mekong Tech Co."
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>
          </div>

          {/* Job Type Pills */}
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Clock size={15} className="text-muted" />
              Employment Type
            </span>
            <div className="flex flex-wrap gap-2">
              {JOB_TYPE_OPTIONS.map((option) => {
                const active = jobType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setJobType(option.value)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--brand)] text-white dark:text-slate-950'
                        : 'border border-line bg-surface text-ink hover:bg-hover'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location, Salary, Experience, Deadline */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <MapPin size={15} className="text-muted" />
                Location <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                maxLength={150}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Phnom Penh or Remote"
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <DollarSign size={15} className="text-muted" />
                Salary Range
              </span>
              <input
                type="text"
                maxLength={100}
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder="e.g. $800 - $1,500 / month"
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Award size={15} className="text-muted" />
                Experience Level
              </span>
              <input
                type="text"
                maxLength={100}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="e.g. 2+ years or Fresh graduate"
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Calendar size={15} className="text-muted" />
                Application Deadline
              </span>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink focus:border-[var(--brand)] focus:outline-none"
              />
            </label>
          </div>

          {/* Description */}
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <FileText size={15} className="text-muted" />
              Job Description <span className="text-rose-500">*</span>
            </span>
            <textarea
              required
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the role, responsibilities, and team..."
              className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-[1.6] text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

          {/* Requirements */}
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <ListChecks size={15} className="text-muted" />
              Requirements
            </span>
            <textarea
              rows={4}
              maxLength={3000}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder={
                'Write one requirement per line, e.g.\nBachelor degree in Computer Science\nExperience with React and TypeScript\nGood English communication'
              }
              className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-[1.6] text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

          {/* Contact Information */}
          <div className="space-y-3 rounded-2xl border border-line bg-subtle/60 p-4">
            <p className="text-sm font-semibold text-ink">How Candidates Can Contact You</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Mail size={13} />
                  Email
                </span>
                <input
                  type="email"
                  maxLength={120}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="hr@company.com"
                  className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Phone size={13} />
                  Phone
                </span>
                <input
                  type="tel"
                  maxLength={50}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+855 12 345 678"
                  className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <Send size={13} />
                Telegram or Application Link
              </span>
              <input
                type="url"
                maxLength={300}
                value={contactLink}
                onChange={(e) => setContactLink(e.target.value)}
                placeholder="https://t.me/username or https://company.com/apply"
                className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-hover disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50 dark:text-slate-950"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              {isEditing ? 'Save Changes' : 'Publish Job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default JobFormModal;
