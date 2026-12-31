export type MarketplaceCategory =
  | 'ELECTRONICS'
  | 'FASHION'
  | 'HOME_GARDEN'
  | 'VEHICLES'
  | 'PROPERTY'
  | 'SPORTS'
  | 'BABY_KIDS'
  | 'BOOKS_MUSIC'
  | 'BEAUTY'
  | 'PETS'
  | 'FOOD'
  | 'SERVICES'
  | 'OTHER';

export type ListingCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR' | 'FOR_PARTS';

export type ListingStatus = 'ACTIVE' | 'SOLD' | 'HIDDEN';

export type MarketplaceSort = 'newest' | 'price_asc' | 'price_desc' | 'popular';

export interface MarketplaceSeller {
  userId: number;
  username: string;
  nickname?: string | null;
  profile?: string | null;
  verified?: boolean;
}

export interface MarketplaceListing {
  id: number;
  title: string;
  description: string;
  price: number;
  currency: string;
  category: MarketplaceCategory;
  condition: ListingCondition;
  status: ListingStatus;
  location: string;
  negotiable: boolean;
  images: string[];
  viewCount: number;
  seller: MarketplaceSeller;
  createdAt: string;
  updatedAt?: string | null;
  soldAt?: string | null;
}

export interface MarketplacePage {
  content: MarketplaceListing[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  last: boolean;
}

export interface MarketplaceListingPayload {
  title: string;
  description: string;
  price: string;
  currency: string;
  category: MarketplaceCategory;
  condition: ListingCondition;
  location: string;
  negotiable: boolean;
  keptImages?: string[];
  imageFiles?: File[];
  removeImages?: boolean;
}

export const MARKETPLACE_CATEGORY_OPTIONS: { value: MarketplaceCategory; label: string }[] = [
  { value: 'ELECTRONICS', label: 'Electronics' },
  { value: 'FASHION', label: 'Fashion' },
  { value: 'HOME_GARDEN', label: 'Home & Garden' },
  { value: 'VEHICLES', label: 'Vehicles' },
  { value: 'PROPERTY', label: 'Property' },
  { value: 'SPORTS', label: 'Sports & Outdoors' },
  { value: 'BABY_KIDS', label: 'Baby & Kids' },
  { value: 'BOOKS_MUSIC', label: 'Books & Music' },
  { value: 'BEAUTY', label: 'Beauty' },
  { value: 'PETS', label: 'Pets' },
  { value: 'FOOD', label: 'Food & Drinks' },
  { value: 'SERVICES', label: 'Services' },
  { value: 'OTHER', label: 'Other' },
];

export const LISTING_CONDITION_OPTIONS: { value: ListingCondition; label: string }[] = [
  { value: 'NEW', label: 'Brand new' },
  { value: 'LIKE_NEW', label: 'Like new' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'FOR_PARTS', label: 'For parts' },
];

export const MARKETPLACE_SORT_OPTIONS: { value: MarketplaceSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'popular', label: 'Most viewed' },
];

export const CURRENCY_OPTIONS: { value: string; label: string }[] = [
  { value: 'USD', label: 'USD ($)' },
  { value: 'KHR', label: 'KHR (៛)' },
];

export const getCategoryLabel = (category: MarketplaceCategory): string =>
  MARKETPLACE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? 'Other';

export const getConditionLabel = (condition: ListingCondition): string =>
  LISTING_CONDITION_OPTIONS.find((option) => option.value === condition)?.label ?? 'Good';

export const getStatusLabel = (status: ListingStatus): string => {
  switch (status) {
    case 'SOLD':
      return 'Sold';
    case 'HIDDEN':
      return 'Hidden';
    default:
      return 'Available';
  }
};

export const formatPrice = (price: number, currency = 'USD'): string => {
  if (price === 0) return 'Free';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${currency} ${price.toLocaleString()}`;
  }
};

export const formatListingAge = (relativeTime: string): string => {
  if (!relativeTime || relativeTime === 'now') return 'Just now';
  return relativeTime.includes(' ') ? relativeTime : `${relativeTime} ago`;
};

