export type Country = 'GH' | 'NG';
export type Currency = 'GHS' | 'NGN';
export type BookFormat = 'PDF' | 'EPUB';
export type BookStatus = 'pending' | 'approved' | 'unpublished' | 'removed';

export type BookCategory =
  | 'WASSCE and exams'
  | 'University notes'
  | 'Business'
  | 'Faith'
  | 'Fiction'
  | 'Children'
  | 'Self-help'
  | 'Technology';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  country: Country;
  city: string;
  currency: Currency;
  affiliateCode: string;
  plan: 'free';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorCountry: Country;
  isOfficial: boolean;
  title: string;
  author: string;
  description: string;
  category: BookCategory;
  format: BookFormat;
  pages: number;
  filePath: string;
  fileSizeBytes: number;
  coverPath: string;
  baseCurrency: Currency;
  basePriceMinor: number; // integer pesewas or kobo
  commissionPercent: number; // 10..50
  status: BookStatus;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderRecord {
  id: string;
  buyerId: string;
  buyerCountry: Country;
  buyerCurrency: Currency;
  bookId: string;
  bookTitle: string;
  creatorId: string;
  baseCurrency: Currency;
  basePriceMinor: number;
  paidCurrency: Currency;
  paidAmountMinor: number;
  exchangeRateUsed: number;
  platformFeeMinor: number;
  affiliateCommissionPercent: number;
  affiliateShareBaseMinor: number;
  affiliateSharePaidMinor: number;
  creatorShareBaseMinor: number;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentProvider: 'paystack' | 'free';
  paystackReference?: string;
  affiliateCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PurchaseRecord {
  id: string;
  buyerId: string;
  bookId: string;
  orderId: string;
  bookTitle: string;
  bookAuthor: string;
  bookFormat: BookFormat;
  coverPath: string;
  filePath: string;
  creatorName: string;
  paidCurrency: Currency;
  paidAmountMinor: number;
  createdAt?: unknown;
}

export interface CountrySetting {
  country: Country;
  currency: Currency;
  platformFeePercent: number;
  platformFeeFlatMinor: number;
  minPaidPriceMinor: number;
  minWithdrawalMinor: number;
  updatedAt?: unknown;
}

export interface ExchangeRateSetting {
  baseRateNgnPerGhs: number;
  manualOverrideEnabled: boolean;
  manualRateNgnPerGhs?: number;
  safetyMarginPercent: number;
  source?: string;
  updatedAt?: unknown;
}

export interface ReviewRecord {
  id: string;
  bookId: string;
  purchaseId: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  comment: string;
  creatorReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
