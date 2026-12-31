import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  DollarSign,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import BottomNav from '../components/BottomNav';
import JobFormModal from '../components/JobFormModal';
import VerifiedBadge from '../components/VerifiedBadge';
import { jobService } from '../service/jobService';
import {
  JOB_TYPE_OPTIONS,
  getJobTypeLabel,
  type JobPostItem,
  type JobType,
} from '../types/job';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { getApiErrorMessage } from '../lib/apiError';
import { formatDate, formatPostTime } from '../lib/format';
import { useAppContext } from '../context/appContext';
import CreatePostModal from '../components/CreatePostModal';

const PAGE_SIZE = 12;

const Jobs = () => {
  const navigate = useNavigate();
  const { isPostModelOpen, setIsPostModelOpen } = useAppContext();

  const [jobs, setJobs] = useState<JobPostItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<JobType | ''>('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [totalElements, setTotalElements] = useState(0);
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);

  const debouncedQuery = useDebouncedValue(searchQuery.trim(), 300);

  const fetchJobs = useCallback(
    async (pageNumber: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const response = await jobService.getJobs({
          page: pageNumber,
          size: PAGE_SIZE,
          q: debouncedQuery,
          jobType: selectedType,
        });
        if (response.success && response.data) {
          setJobs((prev) =>
            append ? [...prev, ...response.data.content] : response.data.content,
          );
          setPage(response.data.page);
          setHasMore(response.data.hasNext);
          setTotalElements(response.data.totalElements);
        }
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to load job postings.'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedQuery, selectedType],
  );

  useEffect(() => {
    void fetchJobs(0, false);
  }, [fetchJobs]);

  const handleJobCreated = (newJob: JobPostItem) => {
    setJobs((prev) => [newJob, ...prev]);
    setTotalElements((prev) => prev + 1);
  };

  return (
    <main className="min-h-screen w-full bg-page pb-20 md:pb-0">
      <Navbar className="md:hidden" />

      <div className="mx-auto flex min-h-screen w-full max-w-[1230px] justify-center">
        <aside className="sticky top-0 z-40 hidden h-screen w-[72px] shrink-0 border-r border-line md:block desk:w-[260px]">
          <Sidebar onOpenPost={() => setIsPostModelOpen?.(true)} />
        </aside>

        <section className="flex min-h-screen w-full max-w-[970px] flex-1 min-w-0 flex-col">
          {/* Header */}
          <div className="sticky top-0 z-30 border-b border-line bg-page/95 px-4 py-4 backdrop-blur-sm sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="flex items-center gap-2 text-xl font-bold text-ink">
                  <Briefcase size={22} className="text-brand" />
                  Jobs & Recruitment
                </h1>
                <p className="mt-0.5 text-sm text-muted">
                  Discover open roles or post a job to recruit candidates.
                  {totalElements > 0 ? ` · ${totalElements} open ${totalElements === 1 ? 'role' : 'roles'}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsJobModalOpen(true)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
              >
                <Plus size={17} />
                Post a Job
              </button>
            </div>

            {/* Search & Filters */}
            <div className="mt-4 flex flex-col gap-3">
              <div className="relative max-w-xl">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search job title, company, or location..."
                  aria-label="Search jobs"
                  className="h-11 w-full rounded-full border border-transparent bg-subtle pl-10 pr-10 text-sm text-ink placeholder:text-muted focus:border-line focus:bg-surface focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:bg-hover hover:text-ink"
                    aria-label="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedType('')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedType === ''
                      ? 'bg-ink text-page'
                      : 'border border-line bg-surface text-ink hover:bg-hover'
                  }`}
                >
                  All
                </button>
                {JOB_TYPE_OPTIONS.map((option) => {
                  const active = selectedType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSelectedType(option.value)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-ink text-page'
                          : 'border border-line bg-surface text-ink hover:bg-hover'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Job List */}
          <div className="flex-1 px-4 py-5 sm:px-6">
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="animate-pulse rounded-2xl border border-line bg-surface p-5"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="h-14 w-14 shrink-0 rounded-2xl bg-subtle" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-2/3 rounded-full bg-subtle" />
                        <div className="h-3.5 w-1/3 rounded-full bg-subtle" />
                      </div>
                    </div>
                    <div className="mt-4 space-y-2">
                      <div className="h-3 w-full rounded-full bg-subtle" />
                      <div className="h-3 w-4/5 rounded-full bg-subtle" />
                    </div>
                  </div>
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                  <Briefcase size={22} />
                </div>
                <h2 className="text-base font-semibold text-ink">
                  {debouncedQuery || selectedType ? 'No matching jobs found' : 'No job postings yet'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {debouncedQuery || selectedType
                    ? 'Try clearing your search or choosing a different employment type.'
                    : 'Be the first to post an open role and recruit candidates.'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsJobModalOpen(true)}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
                >
                  <Plus size={16} />
                  Post a Job
                </button>
              </div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  {jobs.map((job) => (
                    <article
                      key={job.id}
                      onClick={() => navigate(`/jobs/${job.id}`)}
                      className="group flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-subtle">
                          {job.companyLogo ? (
                            <img
                              src={job.companyLogo}
                              alt={`${job.companyName} logo`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Building2 size={24} className="text-muted" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-[16px] font-semibold leading-[1.5] text-ink group-hover:text-brand">
                            {job.title}
                          </h2>
                          <p className="flex items-center gap-1 truncate text-sm text-muted">
                            <span className="truncate font-medium text-ink/80">{job.companyName}</span>
                            {job.author?.verified && <VerifiedBadge size="xs" />}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 text-xs font-medium text-muted">
                          {formatPostTime(job.createdAt)}
                        </span>
                      </div>

                      {/* Metadata pills with icons */}
                      <div className="mt-4 flex flex-wrap gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 font-semibold text-brand">
                          <Clock size={12} />
                          {getJobTypeLabel(job.jobType)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-1 font-medium text-ink">
                          <MapPin size={12} className="text-muted" />
                          {job.location}
                        </span>
                        {job.salary && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-1 font-medium text-ink">
                            <DollarSign size={12} className="text-muted" />
                            {job.salary}
                          </span>
                        )}
                        {job.experience && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-1 font-medium text-ink">
                            <Award size={12} className="text-muted" />
                            {job.experience}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 line-clamp-2 text-sm leading-[1.6] text-muted">
                        {job.description}
                      </p>

                      {/* Footer row: deadline, contact icons, view arrow */}
                      <div className="mt-auto pt-4">
                        <div className="flex items-center justify-between gap-2 border-t border-line pt-3.5">
                        <div className="flex min-w-0 items-center gap-3 text-xs text-muted">
                          {job.deadline && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <Calendar size={13} />
                              Due {formatDate(job.deadline)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-2">
                            {job.contactEmail && <Mail size={13} aria-label="Email available" />}
                            {job.contactPhone && <Phone size={13} aria-label="Phone available" />}
                            {job.contactLink && <Send size={13} aria-label="Apply link available" />}
                          </span>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-brand">
                          View details
                          <ChevronRight size={14} />
                        </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-6 text-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void fetchJobs(page + 1, true)}
                      className="rounded-full border border-line bg-surface px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-hover disabled:opacity-50"
                    >
                      {loadingMore ? 'Loading...' : 'Load more jobs'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <BottomNav />

      {isJobModalOpen && (
        <JobFormModal
          onClose={() => setIsJobModalOpen(false)}
          onSaved={handleJobCreated}
        />
      )}

      {isPostModelOpen && <CreatePostModal onPostCreated={() => setIsPostModelOpen?.(false)} />}
    </main>
  );
};

export default Jobs;
