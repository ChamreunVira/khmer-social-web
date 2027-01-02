import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  FileText,
  ListChecks,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../../app/layout/Navbar';
import Sidebar from '../../app/layout/Sidebar';
import BottomNav from '../../app/layout/BottomNav';
import Avatar from '../../components/ui/Avatar';
import VerifiedBadge from '../../components/ui/VerifiedBadge';
import JobFormModal from './components/JobFormModal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { jobService } from './api/jobService';
import { getJobTypeLabel, type JobPostItem } from './types/job';
import { useAppContext } from '../../app/appContext';
import { getApiErrorMessage } from '../../lib/apiError';
import { formatDate, formatPostTime, getDisplayName, isEmailLike } from '../../lib/format';
import { getSafeHttpUrl, getSafePhoneNumber } from '../../lib/url';
import { getProfilePath } from '../../lib/routes';

const parseRequirementLines = (raw?: string | null): string[] => {
  if (!raw) return [];
  return raw
    .split('\n')
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean);
};

const JobDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userProfile, setIsPostModelOpen } = useAppContext();

  const [job, setJob] = useState<JobPostItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError('Invalid job posting link.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    jobService
      .getJobById(numericId)
      .then((response) => {
        if (!active) return;
        if (response.success && response.data) {
          setJob(response.data);
        } else {
          setError(response.message || 'Job posting not found.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Job posting not found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async () => {
    if (!job || deleting) return;
    setDeleting(true);
    try {
      await jobService.deleteJob(job.id);
      toast.success('Job posting deleted.');
      navigate('/jobs', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete job posting.'));
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const isOwner = Boolean(job && userProfile?.id && job.author?.userId === userProfile.id);
  const requirementLines = parseRequirementLines(job?.requirements);
  const authorRoute = getProfilePath(job?.author?.nickname) ?? undefined;
  const safeContactLink = getSafeHttpUrl(job?.contactLink);
  const safeContactEmail = job?.contactEmail && isEmailLike(job.contactEmail)
    ? job.contactEmail.trim()
    : null;
  const safeContactPhone = getSafePhoneNumber(job?.contactPhone);
  const hasContact = Boolean(safeContactLink || safeContactEmail || safeContactPhone);

  return (
    <main className="min-h-screen w-full bg-page pb-20 md:pb-0">
      <Navbar className="md:hidden" />

      <div className="mx-auto flex min-h-screen w-full max-w-[1230px] justify-center">
        <aside className="sticky top-0 z-40 hidden h-screen w-[72px] shrink-0 border-r border-line md:block desk:w-[260px]">
          <Sidebar onOpenPost={() => setIsPostModelOpen?.(true)} />
        </aside>

        <section className="flex min-h-screen w-full max-w-[760px] flex-1 min-w-0 flex-col">
          {/* Top Back Bar */}
          <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-page/95 px-4 py-3 backdrop-blur-sm sm:px-6">
            <button
              type="button"
              onClick={() => navigate('/jobs')}
              className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-hover"
            >
              <ArrowLeft size={17} />
              Back to Jobs
            </button>

            {isOwner && job && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-hover"
                >
                  <Pencil size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 px-4 py-6 sm:px-6">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
                <Loader2 size={18} className="animate-spin" />
                Loading job details...
              </div>
            ) : error || !job ? (
              <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                <Briefcase size={28} className="mx-auto mb-3 text-muted" />
                <h1 className="text-base font-semibold text-ink">{error || 'Job not found'}</h1>
                <button
                  type="button"
                  onClick={() => navigate('/jobs')}
                  className="mt-4 rounded-full border border-line bg-surface px-5 py-2 text-sm font-semibold text-ink hover:bg-hover"
                >
                  Browse all jobs
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Header Card */}
                <div className="rounded-2xl border border-line bg-surface p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-subtle">
                      {job.companyLogo ? (
                        <img
                          src={job.companyLogo}
                          alt={`${job.companyName} logo`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Building2 size={32} className="text-muted" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                        <Clock size={12} />
                        {getJobTypeLabel(job.jobType)}
                      </span>
                      <h1 className="mt-2 text-2xl font-bold leading-[1.35] text-ink">
                        {job.title}
                      </h1>
                      <p className="mt-1 flex items-center gap-1.5 text-[15px] font-medium text-muted">
                        <Building2 size={16} />
                        <span className="text-ink">{job.companyName}</span>
                        {job.author?.verified && <VerifiedBadge size="sm" />}
                      </p>
                    </div>
                  </div>

                  {/* Key Info Grid with Icons */}
                  <div className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted">
                        <MapPin size={17} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs text-muted">Location</p>
                        <p className="truncate text-sm font-semibold text-ink">{job.location}</p>
                      </div>
                    </div>

                    {job.salary && (
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted">
                          <DollarSign size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs text-muted">Salary</p>
                          <p className="truncate text-sm font-semibold text-ink">{job.salary}</p>
                        </div>
                      </div>
                    )}

                    {job.experience && (
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted">
                          <Award size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs text-muted">Experience</p>
                          <p className="truncate text-sm font-semibold text-ink">{job.experience}</p>
                        </div>
                      </div>
                    )}

                    {job.deadline && (
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted">
                          <Calendar size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs text-muted">Deadline</p>
                          <p className="truncate text-sm font-semibold text-ink">
                            {formatDate(job.deadline)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Job Description */}
                <section className="rounded-2xl border border-line bg-surface p-6">
                  <h2 className="mb-3 flex items-center gap-2 text-[16px] font-semibold text-ink">
                    <FileText size={18} className="text-brand" />
                    Job Description
                  </h2>
                  <p className="whitespace-pre-wrap text-[15px] leading-[1.6] text-ink">
                    {job.description}
                  </p>
                </section>

                {/* Requirements */}
                {requirementLines.length > 0 && (
                  <section className="rounded-2xl border border-line bg-surface p-6">
                    <h2 className="mb-3 flex items-center gap-2 text-[16px] font-semibold text-ink">
                      <ListChecks size={18} className="text-brand" />
                      Requirements
                    </h2>
                    <ul className="space-y-2.5">
                      {requirementLines.map((line, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-[15px] leading-[1.6] text-ink">
                          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Contact & Apply Card */}
                <section className="rounded-2xl border border-line bg-surface p-6">
                  <h2 className="mb-3 flex items-center gap-2 text-[16px] font-semibold text-ink">
                    <Send size={18} className="text-brand" />
                    Contact & Apply
                  </h2>

                  {hasContact ? (
                    <div className="flex flex-wrap gap-3">
                      {safeContactLink && (
                        <a
                          href={safeContactLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
                        >
                          <ExternalLink size={16} />
                          Apply / Message
                        </a>
                      )}
                      {safeContactEmail && (
                        <a
                          href={`mailto:${safeContactEmail}?subject=${encodeURIComponent(`Application for ${job.title}`)}`}
                          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-hover"
                        >
                          <Mail size={16} className="text-muted" />
                          {safeContactEmail}
                        </a>
                      )}
                      {safeContactPhone && (
                        <a
                          href={`tel:${safeContactPhone}`}
                          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-hover"
                        >
                          <Phone size={16} className="text-muted" />
                          {job?.contactPhone}
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">
                      No direct contact info listed. Reach out to the recruiter via their profile below.
                    </p>
                  )}

                  {/* Posted By */}
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
                    <button
                      type="button"
                      onClick={() => authorRoute && navigate(authorRoute)}
                      className="flex min-w-0 items-center gap-2.5 text-left"
                    >
                      <Avatar src={job.author?.profile} name={getDisplayName(job.author)} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted">Posted by</p>
                        <p className="flex items-center gap-1 truncate text-sm font-semibold text-ink hover:underline">
                          <span className="truncate">{getDisplayName(job.author)}</span>
                          {job.author?.verified && <VerifiedBadge size="xs" />}
                        </p>
                      </div>
                    </button>
                    <span className="shrink-0 text-xs text-muted">
                      {formatPostTime(job.createdAt)} ago
                    </span>
                  </div>
                </section>
              </div>
            )}
          </div>
        </section>
      </div>

      <BottomNav />

      {editOpen && job && (
        <JobFormModal
          initialJob={job}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => setJob(updated)}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete job posting?"
        message="This will permanently remove this job listing for all candidates."
        confirmLabel="Delete job"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => !deleting && setConfirmDeleteOpen(false)}
      />
    </main>
  );
};

export default JobDetail;
