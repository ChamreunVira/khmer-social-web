import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  ImageOff,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  RotateCcw,
  Share2,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../../app/layout/Navbar';
import Sidebar from '../../app/layout/Sidebar';
import BottomNav from '../../app/layout/BottomNav';
import Avatar from '../../components/ui/Avatar';
import VerifiedBadge from '../../components/ui/VerifiedBadge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import MarketplaceFormModal from './components/MarketplaceFormModal';
import { marketplaceService } from './api/marketplaceService';
import { chatService } from '../chat';
import {
  formatListingAge,
  formatPrice,
  getCategoryLabel,
  getConditionLabel,
  type ListingStatus,
  type MarketplaceListing,
} from './types/marketplace';
import { useAppContext } from '../../app/appContext';
import { getApiErrorMessage } from '../../lib/apiError';
import { formatPostTime, getDisplayName } from '../../lib/format';
import { getProfilePath } from '../../lib/routes';
import { useSeo } from '../../lib/seo';

const MarketplaceDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userProfile, setIsPostModelOpen } = useAppContext();

  const [listing, setListing] = useState<MarketplaceListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);

  useSeo({
    title: listing ? `${listing.title} · Marketplace` : 'Marketplace Listing',
    description: listing
      ? `${formatPrice(listing.price, listing.currency)} · ${listing.title} in ${listing.location}`
      : 'Browse items for sale on the khsocial marketplace.',
    path: `/marketplace/${id ?? ''}`,
    image: listing?.images?.[0],
    type: 'article',
  });

  useEffect(() => {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError('Invalid listing link.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    setActiveImage(0);

    marketplaceService
      .getListingById(numericId)
      .then((response) => {
        if (!active) return;
        if (response.success && response.data) {
          setListing(response.data);
        } else {
          setError(response.message || 'Listing not found.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Listing not found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async () => {
    if (!listing || deleting) return;
    setDeleting(true);
    try {
      await marketplaceService.deleteListing(listing.id);
      toast.success('Listing deleted.');
      navigate('/marketplace', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete listing.'));
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleStatusChange = async (status: ListingStatus) => {
    if (!listing || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const response = await marketplaceService.updateStatus(listing.id, status);
      if (response.success && response.data) {
        setListing(response.data);
        toast.success(
          status === 'SOLD'
            ? 'Marked as sold.'
            : status === 'HIDDEN'
              ? 'Listing hidden from the marketplace.'
              : 'Listing is now available.',
        );
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update listing status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleContactSeller = async () => {
    if (!listing || openingChat) return;
    setOpeningChat(true);
    try {
      const response = await chatService.openListingConversation(listing.id);
      if (response.success && response.data) {
        navigate(`/chats/${response.data.id}`);
      } else {
        toast.error(response.message || 'Failed to start conversation.');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to start conversation.'));
    } finally {
      setOpeningChat(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: listing?.title ?? 'Marketplace listing',
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('Listing link copied to clipboard.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      toast.error('Unable to share this listing.');
    }
  };

  const images = listing?.images ?? [];
  const currentImage = images[activeImage];
  const isOwner = Boolean(
    listing && userProfile?.id && listing.seller?.userId === userProfile.id,
  );
  const sellerRoute =
    getProfilePath(listing?.seller?.nickname) ??
    getProfilePath(listing?.seller?.username) ??
    undefined;

  return (
    <main className="min-h-screen w-full bg-page pb-20 md:pb-0">
      <Navbar className="md:hidden" />

      <div className="mx-auto flex min-h-screen w-full max-w-[1230px] justify-center">
        <aside className="sticky top-0 z-40 hidden h-screen w-[72px] shrink-0 border-r border-line md:block desk:w-[260px]">
          <Sidebar onOpenPost={() => setIsPostModelOpen?.(true)} />
        </aside>

        <section className="flex min-h-screen w-full max-w-[970px] flex-1 min-w-0 flex-col">
          {/* Top Bar */}
          <div className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-page/95 px-4 py-3 backdrop-blur-sm sm:px-6">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-hover"
            >
              <ArrowLeft size={17} />
              Back to Marketplace
            </button>

            <div className="flex items-center gap-2">
              {listing && (
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-hover"
                >
                  <Share2 size={13} />
                  Share
                </button>
              )}
              {isOwner && listing && (
                <>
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
                </>
              )}
            </div>
          </div>

          <div className="flex-1 px-4 py-6 sm:px-6">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
                <Loader2 size={18} className="animate-spin" />
                Loading listing...
              </div>
            ) : error || !listing ? (
              <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                <Store size={28} className="mx-auto mb-3 text-muted" />
                <h1 className="text-base font-semibold text-ink">{error || 'Listing not found'}</h1>
                <button
                  type="button"
                  onClick={() => navigate('/marketplace')}
                  className="mt-4 rounded-full border border-line bg-surface px-5 py-2 text-sm font-semibold text-ink hover:bg-hover"
                >
                  Browse marketplace
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {listing.status === 'SOLD' && (
                  <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    <CheckCircle2 size={17} />
                    This item has been sold.
                  </div>
                )}
                {listing.status === 'HIDDEN' && (
                  <div className="flex items-center gap-2 rounded-2xl border border-line bg-subtle px-4 py-3 text-sm font-medium text-muted">
                    <Eye size={17} />
                    This listing is hidden and only visible to you.
                  </div>
                )}

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  {/* Image Gallery */}
                  <div className="space-y-3">
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-subtle">
                      {currentImage ? (
                        <img
                          src={currentImage}
                          alt={listing.title}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <ImageOff size={36} />
                        </div>
                      )}

                      {images.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveImage((prev) => (prev - 1 + images.length) % images.length)
                            }
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-slate-950/60 p-2 text-white transition-colors hover:bg-slate-950/80"
                            aria-label="Previous photo"
                          >
                            <ChevronLeft size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveImage((prev) => (prev + 1) % images.length)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-slate-950/60 p-2 text-white transition-colors hover:bg-slate-950/80"
                            aria-label="Next photo"
                          >
                            <ChevronRight size={18} />
                          </button>
                          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-950/70 px-2.5 py-1 text-xs font-semibold text-white">
                            {activeImage + 1}/{images.length}
                          </span>
                        </>
                      )}
                    </div>

                    {images.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                        {images.map((url, index) => (
                          <button
                            key={`${url}-${index}`}
                            type="button"
                            onClick={() => setActiveImage(index)}
                            className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                              index === activeImage
                                ? 'border-[var(--brand)]'
                                : 'border-transparent hover:border-line'
                            }`}
                            aria-label={`View photo ${index + 1}`}
                          >
                            <img
                              src={url}
                              alt={`${listing.title} photo ${index + 1}`}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Details Panel */}
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-line bg-surface p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
                          <Tag size={12} />
                          {getCategoryLabel(listing.category)}
                        </span>
                        <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-medium text-ink">
                          {getConditionLabel(listing.condition)}
                        </span>
                        {listing.status === 'SOLD' && (
                          <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                            Sold
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-2xl font-bold text-ink">
                        {formatPrice(listing.price, listing.currency)}
                      </p>
                      {listing.negotiable && (
                        <p className="mt-0.5 text-xs font-medium text-brand">Price negotiable</p>
                      )}
                      <h1 className="mt-1.5 text-xl font-bold leading-snug text-ink">
                        {listing.title}
                      </h1>

                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={15} />
                          {listing.location}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Eye size={15} />
                          {listing.viewCount} {listing.viewCount === 1 ? 'view' : 'views'}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        Listed {formatListingAge(formatPostTime(listing.createdAt))}
                      </p>

                      {isOwner ? (
                        <div className="mt-5 space-y-2 border-t border-line pt-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                            Manage listing
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {listing.status === 'ACTIVE' && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingStatus}
                                  onClick={() => void handleStatusChange('SOLD')}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50 dark:text-slate-950"
                                >
                                  {updatingStatus ? (
                                    <Loader2 size={13} className="animate-spin" />
                                  ) : (
                                    <CheckCircle2 size={13} />
                                  )}
                                  Mark as sold
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingStatus}
                                  onClick={() => void handleStatusChange('HIDDEN')}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-hover disabled:opacity-50"
                                >
                                  <Eye size={13} />
                                  Hide listing
                                </button>
                              </>
                            )}
                            {listing.status !== 'ACTIVE' && (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => void handleStatusChange('ACTIVE')}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50 dark:text-slate-950"
                              >
                                {updatingStatus ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <RotateCcw size={13} />
                                )}
                                {listing.status === 'SOLD' ? 'Relist item' : 'Publish listing'}
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-5 space-y-2">
                          <button
                            type="button"
                            disabled={openingChat}
                            onClick={() => void handleContactSeller()}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-60 dark:text-slate-950"
                          >
                            {openingChat ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <MessageCircle size={16} />
                            )}
                            Contact Seller
                          </button>
                          {sellerRoute && (
                            <button
                              type="button"
                              onClick={() => navigate(sellerRoute)}
                              className="inline-flex w-full items-center justify-center rounded-full border border-line bg-surface px-5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-hover"
                            >
                              View seller profile
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Seller card */}
                    <div className="rounded-2xl border border-line bg-surface p-5">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
                        Seller
                      </p>
                      <button
                        type="button"
                        disabled={!sellerRoute}
                        onClick={() => sellerRoute && navigate(sellerRoute)}
                        className="flex w-full min-w-0 items-center gap-3 text-left"
                      >
                        <Avatar
                          src={listing.seller?.profile}
                          name={getDisplayName(listing.seller)}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1 truncate text-sm font-semibold text-ink hover:underline">
                            <span className="truncate">{getDisplayName(listing.seller)}</span>
                            {listing.seller?.verified && <VerifiedBadge size="xs" />}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {listing.seller?.nickname
                              ? `@${listing.seller.nickname.replace(/^@/, '')}`
                              : 'khsocial member'}
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <section className="rounded-2xl border border-line bg-surface p-6">
                  <h2 className="mb-3 text-[16px] font-semibold text-ink">Description</h2>
                  <p className="whitespace-pre-wrap text-[15px] leading-[1.7] text-ink">
                    {listing.description}
                  </p>
                </section>

                {/* Item details */}
                <section className="rounded-2xl border border-line bg-surface p-6">
                  <h2 className="mb-4 flex items-center gap-2 text-[16px] font-semibold text-ink">
                    <Package size={18} className="text-brand" />
                    Item Details
                  </h2>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <dt className="text-xs text-muted">Category</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink">
                        {getCategoryLabel(listing.category)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Condition</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink">
                        {getConditionLabel(listing.condition)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Location</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink">{listing.location}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Price</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink">
                        {formatPrice(listing.price, listing.currency)}
                        {listing.negotiable ? ' · Negotiable' : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Status</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink">
                        {listing.status === 'ACTIVE'
                          ? 'Available'
                          : listing.status === 'SOLD'
                            ? 'Sold'
                            : 'Hidden'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Views</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink">{listing.viewCount}</dd>
                    </div>
                  </dl>
                </section>
              </div>
            )}
          </div>
        </section>
      </div>

      <BottomNav />

      {editOpen && listing && (
        <MarketplaceFormModal
          initialListing={listing}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => {
            setListing(updated);
            setActiveImage(0);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete listing?"
        message="This will permanently remove this listing from the marketplace."
        confirmLabel="Delete listing"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => !deleting && setConfirmDeleteOpen(false)}
      />
    </main>
  );
};

export default MarketplaceDetail;
