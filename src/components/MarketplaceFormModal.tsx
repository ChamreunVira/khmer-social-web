import React, { useEffect, useRef, useState } from 'react';
import {
  DollarSign,
  FileText,
  ImagePlus,
  Loader2,
  MapPin,
  Package,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  CURRENCY_OPTIONS,
  LISTING_CONDITION_OPTIONS,
  MARKETPLACE_CATEGORY_OPTIONS,
  type ListingCondition,
  type MarketplaceCategory,
  type MarketplaceListing,
} from '../types/marketplace';
import { marketplaceService } from '../service/marketplaceService';
import { getApiErrorMessage } from '../lib/apiError';
import {
  optimizeImage,
  validateImageFile,
  MAX_POST_IMAGE_SIZE_BYTES,
} from '../lib/mediaOptimizer';

const MAX_LISTING_IMAGES = 6;

interface NewImage {
  id: string;
  file: File;
  preview: string;
}

interface MarketplaceFormModalProps {
  initialListing?: MarketplaceListing | null;
  onClose: () => void;
  onSaved: (listing: MarketplaceListing) => void;
}

const MarketplaceFormModal: React.FC<MarketplaceFormModalProps> = ({
  initialListing,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(initialListing);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const newImagesRef = useRef<NewImage[]>([]);

  const [title, setTitle] = useState(initialListing?.title ?? '');
  const [description, setDescription] = useState(initialListing?.description ?? '');
  const [price, setPrice] = useState(
    initialListing ? String(initialListing.price) : '',
  );
  const [currency, setCurrency] = useState(initialListing?.currency ?? 'USD');
  const [category, setCategory] = useState<MarketplaceCategory>(
    initialListing?.category ?? 'ELECTRONICS',
  );
  const [condition, setCondition] = useState<ListingCondition>(
    initialListing?.condition ?? 'GOOD',
  );
  const [location, setLocation] = useState(initialListing?.location ?? '');
  const [negotiable, setNegotiable] = useState(initialListing?.negotiable ?? false);
  const [existingImages, setExistingImages] = useState<string[]>(
    initialListing?.images ?? [],
  );
  const [newImages, setNewImages] = useState<NewImage[]>([]);
  const [processingImages, setProcessingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  newImagesRef.current = newImages;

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
      newImagesRef.current.forEach((image) => URL.revokeObjectURL(image.preview));
    };
  }, []);

  const totalImages = existingImages.length + newImages.length;

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_LISTING_IMAGES - totalImages;
    if (remainingSlots <= 0) {
      toast.error(`You can add up to ${MAX_LISTING_IMAGES} photos per listing.`);
      return;
    }

    const selected = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      toast.info(`Only ${remainingSlots} more photo${remainingSlots === 1 ? '' : 's'} can be added.`);
    }

    setProcessingImages(true);
    try {
      const prepared: NewImage[] = [];
      for (const file of selected) {
        const validationError = validateImageFile(file, {
          label: 'Listing photo',
          maxSourceBytes: MAX_POST_IMAGE_SIZE_BYTES,
        });
        if (validationError) {
          toast.error(validationError);
          continue;
        }
        const optimized = await optimizeImage(file, {
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 0.82,
        });
        if (optimized.size > MAX_POST_IMAGE_SIZE_BYTES) {
          toast.error('Listing photo must be 10 MB or smaller.');
          continue;
        }
        prepared.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file: optimized,
          preview: URL.createObjectURL(optimized),
        });
      }
      if (prepared.length > 0) {
        setNewImages((prev) => [...prev, ...prepared].slice(0, MAX_LISTING_IMAGES - existingImages.length));
      }
    } finally {
      setProcessingImages(false);
    }
  };

  const removeExistingImage = (index: number) => {
    setExistingImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const removeNewImage = (id: string) => {
    setNewImages((prev) => {
      const target = prev.find((image) => image.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((image) => image.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !location.trim()) {
      toast.error('Please fill in title, description, and location.');
      return;
    }
    const numericPrice = Number(price);
    if (price.trim() === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
      toast.error('Please enter a valid price (0 or more).');
      return;
    }
    if (totalImages === 0) {
      toast.error('Please add at least one photo.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        price: numericPrice.toFixed(2),
        currency,
        category,
        condition,
        location,
        negotiable,
        keptImages: existingImages,
        imageFiles: newImages.map((image) => image.file),
        removeImages: isEditing && existingImages.length === 0,
      };
      const response =
        isEditing && initialListing
          ? await marketplaceService.updateListing(initialListing.id, payload)
          : await marketplaceService.createListing(payload);

      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to save listing.');
      }

      toast.success(isEditing ? 'Listing updated!' : 'Listing published!');
      onSaved(response.data);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save listing.'));
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || processingImages;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="marketplace-form-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:max-h-[90vh] sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Store size={18} />
            </span>
            <div>
              <h2 id="marketplace-form-modal-title" className="text-[16px] font-semibold text-ink">
                {isEditing ? 'Edit Listing' : 'Sell Something'}
              </h2>
              <p className="text-xs text-muted">
                {isEditing
                  ? 'Update your item details and photos.'
                  : 'List an item for sale on the khsocial marketplace.'}
              </p>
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
          {/* Photos */}
          <div className="space-y-3 rounded-2xl border border-line bg-subtle/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-ink">
                  Photos <span className="text-rose-500">*</span>
                </p>
                <p className="text-xs text-muted">
                  Add up to {MAX_LISTING_IMAGES} photos · PNG, JPG, WebP up to 10 MB each.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">
                {totalImages}/{MAX_LISTING_IMAGES}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {existingImages.map((url, index) => (
                <div
                  key={url}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface"
                >
                  <img src={url} alt={`Listing photo ${index + 1}`} className="h-full w-full object-cover" />
                  {index === 0 && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeExistingImage(index)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-slate-950/70 p-1.5 text-white transition-colors hover:bg-rose-600"
                    aria-label={`Remove photo ${index + 1}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {newImages.map((image, index) => (
                <div
                  key={image.id}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface"
                >
                  <img
                    src={image.preview}
                    alt={`New listing photo ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {existingImages.length === 0 && index === 0 && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeNewImage(image.id)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-slate-950/70 p-1.5 text-white transition-colors hover:bg-rose-600"
                    aria-label="Remove new photo"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {totalImages < MAX_LISTING_IMAGES && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-surface text-muted transition-colors hover:border-[var(--brand)] hover:text-brand disabled:opacity-50"
                >
                  {processingImages ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    <ImagePlus size={20} />
                  )}
                  <span className="text-[11px] font-semibold">Add photos</span>
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleImageSelect}
            />
          </div>

          {/* Title */}
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Tag size={15} className="text-muted" />
              Title <span className="text-rose-500">*</span>
            </span>
            <input
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. iPhone 15 Pro Max 256GB"
              className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

          {/* Category & Condition */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Package size={15} className="text-muted" />
                Category <span className="text-rose-500">*</span>
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink focus:border-[var(--brand)] focus:outline-none"
              >
                {MARKETPLACE_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Package size={15} className="text-muted" />
                Condition
              </span>
              <div className="flex flex-wrap gap-2">
                {LISTING_CONDITION_OPTIONS.map((option) => {
                  const active = condition === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setCondition(option.value)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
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
          </div>

          {/* Price & Currency */}
          <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <DollarSign size={15} className="text-muted" />
                Price <span className="text-rose-500">*</span>
              </span>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00 (enter 0 for free)"
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-ink">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink focus:border-[var(--brand)] focus:outline-none"
              >
                {CURRENCY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={negotiable}
              onChange={(e) => setNegotiable(e.target.checked)}
              className="h-4 w-4 rounded border-line accent-[var(--brand)]"
            />
            <span className="font-medium">Price is negotiable</span>
          </label>

          {/* Location */}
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
              placeholder="e.g. Phnom Penh, Toul Kork"
              className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

          {/* Description */}
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <FileText size={15} className="text-muted" />
              Description <span className="text-rose-500">*</span>
            </span>
            <textarea
              required
              rows={5}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the item's details, age, condition, and reason for selling..."
              className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm leading-[1.6] text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </label>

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
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50 dark:text-slate-950"
            >
              {(submitting || processingImages) && <Loader2 size={15} className="animate-spin" />}
              {isEditing ? 'Save Changes' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MarketplaceFormModal;
