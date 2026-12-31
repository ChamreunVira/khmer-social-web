import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Eye,
  ImageOff,
  Loader2,
  MapPin,
  Package,
  Plus,
  Search,
  Store,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import BottomNav from '../components/BottomNav';
import Avatar from '../components/Avatar';
import VerifiedBadge from '../components/VerifiedBadge';
import MarketplaceFormModal from '../components/MarketplaceFormModal';
import CreatePostModal from '../components/CreatePostModal';
import { marketplaceService } from '../service/marketplaceService';
import {
  LISTING_CONDITION_OPTIONS,
  MARKETPLACE_CATEGORY_OPTIONS,
  MARKETPLACE_SORT_OPTIONS,
  formatListingAge,
  formatPrice,
  getCategoryLabel,
  getConditionLabel,
  getStatusLabel,
  type ListingCondition,
  type ListingStatus,
  type MarketplaceCategory,
  type MarketplaceListing,
  type MarketplaceSort,
} from '../types/marketplace';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { getApiErrorMessage } from '../lib/apiError';
import { formatPostTime, getDisplayName } from '../lib/format';
import { useAppContext } from '../context/appContext';
import { useSeo } from '../lib/seo';

const PAGE_SIZE = 12;

const Marketplace = () => {
  const navigate = useNavigate();
  const { isPostModelOpen, setIsPostModelOpen, isLoggedIn, userProfile } = useAppContext();

  useSeo({
    title: 'Marketplace',
    description: 'Buy and sell items locally on the khsocial marketplace.',
    path: '/marketplace',
  });

  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MarketplaceCategory | ''>('');
  const [selectedCondition, setSelectedCondition] = useState<ListingCondition | ''>('');
  const [selectedSort, setSelectedSort] = useState<MarketplaceSort>('newest');
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [myStatus, setMyStatus] = useState<ListingStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [totalElements, setTotalElements] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const debouncedQuery = useDebouncedValue(searchQuery.trim(), 300);

  const fetchListings = useCallback(
    async (pageNumber: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const response =
          scope === 'mine'
            ? await marketplaceService.getMyListings({
                page: pageNumber,
                size: PAGE_SIZE,
                status: myStatus,
              })
            : await marketplaceService.getListings({
                page: pageNumber,
                size: PAGE_SIZE,
                q: debouncedQuery,
                category: selectedCategory,
                condition: selectedCondition,
                sort: selectedSort,
              });
        if (response.success && response.data) {
          setListings((prev) =>
            append ? [...prev, ...response.data.content] : response.data.content,
          );
          setPage(response.data.page);
          setHasMore(response.data.hasNext);
          setTotalElements(response.data.totalElements);
        }
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to load marketplace listings.'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [scope, myStatus, debouncedQuery, selectedCategory, selectedCondition, selectedSort],
  );

  useEffect(() => {
    void fetchListings(0, false);
  }, [fetchListings]);

  const handleListingCreated = (listing: MarketplaceListing) => {
    setListings((prev) => [listing, ...prev]);
    setTotalElements((prev) => prev + 1);
  };

  const openSellModal = () => {
    if (!isLoggedIn) {
      toast.info('Please sign in to sell an item.');
      navigate('/login');
      return;
    }
    setIsFormOpen(true);
  };

  const switchScope = (nextScope: 'all' | 'mine') => {
    if (nextScope === 'mine' && !isLoggedIn) {
      toast.info('Please sign in to view your listings.');
      navigate('/login');
      return;
    }
    setScope(nextScope);
    setMyStatus('');
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('');
    setSelectedCondition('');
    setSelectedSort('newest');
    setMyStatus('');
  };

  const hasActiveFilters =
    scope === 'all'
      ? Boolean(debouncedQuery || selectedCategory || selectedCondition)
      : Boolean(myStatus);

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
                  <Store size={22} className="text-brand" />
                  Marketplace
                </h1>
                <p className="mt-0.5 text-sm text-muted">
                  Buy and sell items in your community.
                  {totalElements > 0
                    ? ` · ${totalElements} ${totalElements === 1 ? 'listing' : 'listings'}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={openSellModal}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
              >
                <Plus size={17} />
                Sell Something
              </button>
            </div>

            {/* Tabs */}
            <div className="mt-4 flex items-center gap-2 border-b border-line">
              <button
                type="button"
                onClick={() => switchScope('all')}
                className={`relative -mb-px px-3 pb-2.5 pt-1 text-sm font-semibold transition-colors ${
                  scope === 'all'
                    ? 'border-b-2 border-[var(--brand)] text-brand'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Browse
              </button>
              <button
                type="button"
                onClick={() => switchScope('mine')}
                className={`relative -mb-px px-3 pb-2.5 pt-1 text-sm font-semibold transition-colors ${
                  scope === 'mine'
                    ? 'border-b-2 border-[var(--brand)] text-brand'
                    : 'text-muted hover:text-ink'
                }`}
              >
                My Listings
              </button>
            </div>

            {/* Search & Filters */}
            <div className="mt-4 flex flex-col gap-3">
              {scope === 'all' && (
                <div className="relative max-w-xl">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search items, brands, or locations..."
                    aria-label="Search marketplace"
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
              )}

              <div className="flex flex-wrap items-center gap-2">
                {scope === 'all' ? (
                  <>
                    <select
                      value={selectedCondition}
                      onChange={(e) =>
                        setSelectedCondition(e.target.value as ListingCondition | '')
                      }
                      aria-label="Filter by condition"
                      className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink focus:border-[var(--brand)] focus:outline-none"
                    >
                      <option value="">Any condition</option>
                      {LISTING_CONDITION_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedSort}
                      onChange={(e) => setSelectedSort(e.target.value as MarketplaceSort)}
                      aria-label="Sort listings"
                      className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink focus:border-[var(--brand)] focus:outline-none"
                    >
                      {MARKETPLACE_SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <select
                    value={myStatus}
                    onChange={(e) => setMyStatus(e.target.value as ListingStatus | '')}
                    aria-label="Filter by status"
                    className="h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink focus:border-[var(--brand)] focus:outline-none"
                  >
                    <option value="">All statuses</option>
                    <option value="ACTIVE">Available</option>
                    <option value="SOLD">Sold</option>
                    <option value="HIDDEN">Hidden</option>
                  </select>
                )}
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-brand hover:bg-brand-soft"
                  >
                    <X size={13} />
                    Clear
                  </button>
                )}
              </div>

              {scope === 'all' && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('')}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCategory === ''
                        ? 'bg-ink text-page'
                        : 'border border-line bg-surface text-ink hover:bg-hover'
                    }`}
                  >
                    All
                  </button>
                  {MARKETPLACE_CATEGORY_OPTIONS.map((option) => {
                    const active = selectedCategory === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setSelectedCategory(option.value)}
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
              )}
            </div>
          </div>

          {/* Listings */}
          <div className="flex-1 px-4 py-5 sm:px-6">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="animate-pulse overflow-hidden rounded-2xl border border-line bg-surface"
                  >
                    <div className="aspect-[4/3] bg-subtle" />
                    <div className="space-y-2 p-4">
                      <div className="h-5 w-1/2 rounded-full bg-subtle" />
                      <div className="h-4 w-4/5 rounded-full bg-subtle" />
                      <div className="h-3 w-2/3 rounded-full bg-subtle" />
                    </div>
                  </div>
                ))}
              </div>
            ) : listings.length === 0 ? (
              <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                  <Store size={22} />
                </div>
                <h2 className="text-base font-semibold text-ink">
                  {scope === 'mine'
                    ? hasActiveFilters
                      ? 'No listings match this filter'
                      : 'You have not listed anything yet'
                    : hasActiveFilters
                      ? 'No matching listings found'
                      : 'No items for sale yet'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {scope === 'mine'
                    ? 'Items you list for sale will show up here.'
                    : hasActiveFilters
                      ? 'Try clearing your search or choosing a different category.'
                      : 'Be the first to list an item for sale in your community.'}
                </p>
                <button
                  type="button"
                  onClick={scope === 'mine' ? openSellModal : clearFilters}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
                >
                  {scope === 'mine' ? (
                    <>
                      <Plus size={16} />
                      Sell Something
                    </>
                  ) : (
                    'Clear filters'
                  )}
                </button>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {listings.map((listing) => {
                    const isOwner = Boolean(
                      userProfile?.id && listing.seller?.userId === userProfile.id,
                    );
                    return (
                      <article
                        key={listing.id}
                        onClick={() => navigate(`/marketplace/${listing.id}`)}
                        className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-subtle">
                          {listing.images?.[0] ? (
                            <img
                              src={listing.images[0]}
                              alt={listing.title}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted">
                              <ImageOff size={28} />
                            </div>
                          )}
                          {listing.status === 'SOLD' && (
                            <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                              Sold
                            </span>
                          )}
                          {scope === 'mine' && listing.status !== 'SOLD' && (
                            <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold text-white">
                              {getStatusLabel(listing.status)}
                            </span>
                          )}
                          {listing.images?.length > 1 && (
                            <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-950/70 px-2 py-1 text-[11px] font-semibold text-white">
                              1/{listing.images.length}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-lg font-bold leading-tight text-ink">
                              {formatPrice(listing.price, listing.currency)}
                            </p>
                            {listing.negotiable && (
                              <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                                Negotiable
                              </span>
                            )}
                          </div>
                          <h2 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-brand">
                            {listing.title}
                          </h2>
                          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                            <span className="inline-flex items-center gap-1">
                              <Package size={12} />
                              {getCategoryLabel(listing.category)}
                            </span>
                            <span className="text-line">·</span>
                            <span>{getConditionLabel(listing.condition)}</span>
                          </div>
                          <div className="mt-2 flex items-center gap-1 text-xs text-muted">
                            <MapPin size={12} className="shrink-0" />
                            <span className="truncate">{listing.location}</span>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <Avatar
                                src={listing.seller?.profile}
                                name={getDisplayName(listing.seller)}
                                size="xs"
                              />
                              <span className="flex min-w-0 items-center gap-1 text-xs font-medium text-ink">
                                <span className="truncate">{getDisplayName(listing.seller)}</span>
                                {listing.seller?.verified && <VerifiedBadge size="xs" />}
                              </span>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted">
                              <Eye size={12} />
                              {listing.viewCount}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                            <span>{formatListingAge(formatPostTime(listing.createdAt))}</span>
                            {isOwner ? (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-brand">
                                Manage
                                <ChevronRight size={13} />
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-brand">
                                View item
                                <ChevronRight size={13} />
                              </span>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {hasMore && (
                  <div className="mt-6 text-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void fetchListings(page + 1, true)}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-hover disabled:opacity-50"
                    >
                      {loadingMore && <Loader2 size={15} className="animate-spin" />}
                      {loadingMore ? 'Loading...' : 'Load more listings'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <BottomNav />

      {isFormOpen && (
        <MarketplaceFormModal
          onClose={() => setIsFormOpen(false)}
          onSaved={handleListingCreated}
        />
      )}

      {isPostModelOpen && <CreatePostModal onPostCreated={() => setIsPostModelOpen?.(false)} />}
    </main>
  );
};

export default Marketplace;
