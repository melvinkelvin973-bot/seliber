import type {
  BookCategory,
  BookRecord,
  Country,
  CountrySetting,
  Currency,
  ExchangeRateSetting,
} from './types';

export const APP_NAME = 'Seliber';
export const OFFICIAL_STORE_NAME = 'Seliber Official';
export const ADMIN_EMAIL = 'melvinkelvin973@gmail.com';
export const MAX_BOOK_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_COVER_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export const CATEGORIES: Array<'All' | BookCategory> = [
  'All',
  'WASSCE and exams',
  'University notes',
  'Business',
  'Faith',
  'Fiction',
  'Children',
  'Self-help',
  'Technology',
];

export const COUNTRIES: Array<{ code: Country; name: string; currency: Currency; symbol: string }> = [
  { code: 'GH', name: 'Ghana', currency: 'GHS', symbol: 'GHS' },
  { code: 'NG', name: 'Nigeria', currency: 'NGN', symbol: '₦' },
];

export const CITIES_BY_COUNTRY: Record<Country, string[]> = {
  GH: [
    'Accra',
    'Kumasi',
    'Tamale',
    'Takoradi',
    'Cape Coast',
    'Ho',
    'Sunyani',
    'Koforidua',
    'Tema',
    'Bolgatanga',
    'Wa',
    'Other',
  ],
  NG: [
    'Lagos',
    'Abuja',
    'Port Harcourt',
    'Ibadan',
    'Kano',
    'Enugu',
    'Benin City',
    'Kaduna',
    'Abeokuta',
    'Warri',
    'Owerri',
    'Other',
  ],
};

export const DEFAULT_COUNTRY_SETTINGS: Record<Country, CountrySetting> = {
  GH: {
    country: 'GH',
    currency: 'GHS',
    platformFeePercent: 10,
    platformFeeFlatMinor: 100, // GHS 1.00
    minPaidPriceMinor: 500, // GHS 5.00
    minWithdrawalMinor: 2000, // GHS 20.00
  },
  NG: {
    country: 'NG',
    currency: 'NGN',
    platformFeePercent: 10,
    platformFeeFlatMinor: 10000, // NGN 100.00
    minPaidPriceMinor: 50000, // NGN 500.00
    minWithdrawalMinor: 200000, // NGN 2,000.00
  },
};

export const DEFAULT_EXCHANGE_RATE: ExchangeRateSetting = {
  baseRateNgnPerGhs: 105,
  manualOverrideEnabled: false,
  safetyMarginPercent: 3,
  source: 'Default starting rate (updates hourly after Cloud Functions deploy)',
};

export function currencyForCountry(country: Country): Currency {
  return country === 'GH' ? 'GHS' : 'NGN';
}

export function currencySymbol(currency: Currency): string {
  return currency === 'GHS' ? 'GHS ' : '₦';
}

export function getEffectiveRate(rate: ExchangeRateSetting): number {
  if (rate.manualOverrideEnabled && rate.manualRateNgnPerGhs && rate.manualRateNgnPerGhs > 0) {
    return rate.manualRateNgnPerGhs;
  }
  return rate.baseRateNgnPerGhs > 0 ? rate.baseRateNgnPerGhs : DEFAULT_EXCHANGE_RATE.baseRateNgnPerGhs;
}

/**
 * Converts a minor-unit price (pesewas/kobo) to the viewer's currency,
 * applying the safety margin and rounding neatly (nearest GHS 1 or NGN 50).
 * No "converted" label is shown to users — prices appear naturally in their currency.
 */
export function convertPriceMinor(
  amountMinor: number,
  fromCurrency: Currency,
  toCurrency: Currency,
  rateSetting: ExchangeRateSetting
): number {
  if (amountMinor <= 0) return 0;
  if (fromCurrency === toCurrency) return amountMinor;

  const rate = getEffectiveRate(rateSetting);
  const marginFactor = 1 + Math.max(0, rateSetting.safetyMarginPercent) / 100;
  const fromMajor = amountMinor / 100;

  if (fromCurrency === 'GHS' && toCurrency === 'NGN') {
    const convertedNgn = fromMajor * rate * marginFactor;
    const roundedNgn = Math.max(50, Math.round(convertedNgn / 50) * 50);
    return roundedNgn * 100;
  }

  const convertedGhs = (fromMajor / rate) * marginFactor;
  const roundedGhs = Math.max(1, Math.round(convertedGhs));
  return roundedGhs * 100;
}

export function formatMoney(amountMinor: number, currency: Currency): string {
  if (amountMinor === 0) return 'Free';
  const major = amountMinor / 100;
  const isWhole = Number.isInteger(major);
  if (currency === 'GHS') {
    return `GHS ${major.toLocaleString('en-GH', {
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `₦${major.toLocaleString('en-NG', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateCreatorSplit(
  basePriceMinor: number,
  commissionPercent: number,
  settings: CountrySetting,
  withAffiliate: boolean
) {
  if (basePriceMinor <= 0) {
    return { platformFeeMinor: 0, affiliateShareMinor: 0, creatorShareMinor: 0 };
  }
  const platformFeeMinor =
    Math.round(basePriceMinor * (settings.platformFeePercent / 100)) + settings.platformFeeFlatMinor;
  const affiliateShareMinor = withAffiliate
    ? Math.round(basePriceMinor * (commissionPercent / 100))
    : 0;
  const creatorShareMinor = Math.max(0, basePriceMinor - platformFeeMinor - affiliateShareMinor);
  return { platformFeeMinor, affiliateShareMinor, creatorShareMinor };
}

export function generateAffiliateCode(seedName: string): string {
  const clean = seedName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'SLB';
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${clean}${rand}`;
}

/**
 * Bundled editorial artwork mapped to storage-style paths so the single storage module
 * can resolve official catalog covers without hardcoding raw URLs in Firestore.
 */
export const BUNDLED_COVER_ASSETS: Record<string, string> = {
  'official/covers/wassce-maths.jpg': '/src/assets/images/cover_wassce_maths_1798630122847.jpg',
  'official/covers/business-westafrica.jpg': '/src/assets/images/cover_business_westafrica_1798630123146.jpg',
  'official/covers/tech-systems.jpg': '/src/assets/images/cover_tech_systems_1798630123131.jpg',
  'official/covers/faith-devotional.jpg': '/src/assets/images/cover_faith_devotional_1798630123579.jpg',
  'official/covers/money-habits.jpg': '/src/assets/images/cover_money_habits_1798630124241.jpg',
  'official/covers/fiction-harmattan.jpg': '/src/assets/images/cover_fiction_harmattan_1798630124920.jpg',
};

/**
 * Official starter ebooks used when an admin explicitly clicks "Seed Starter Catalog"
 * inside /control-room (never auto-seeded on mount). Also shown gracefully as read-only
 * showcase previews if the live Firestore catalog is currently empty.
 */
export const STARTER_OFFICIAL_BOOKS: Array<Omit<BookRecord, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'official-wassce-maths',
    creatorId: 'seliber-official',
    creatorName: OFFICIAL_STORE_NAME,
    creatorCountry: 'GH',
    isOfficial: true,
    title: 'WASSCE Core Maths: Worked Solutions',
    author: 'Kwame Boateng',
    description:
      'Step-by-step worked answers to over 240 past WASSCE core mathematics questions. Covers algebra, trigonometry, geometry, statistics, and timed exam tips written for SHS students.',
    category: 'WASSCE and exams',
    format: 'PDF',
    pages: 186,
    filePath: 'official/books/wassce-core-maths.pdf',
    fileSizeBytes: 8420100,
    coverPath: 'official/covers/wassce-maths.jpg',
    baseCurrency: 'GHS',
    basePriceMinor: 5000, // GHS 50
    commissionPercent: 30,
    status: 'approved',
    salesCount: 318,
    ratingAvg: 4.9,
    ratingCount: 64,
    featured: true,
  },
  {
    id: 'official-lagos-accra-trade',
    creatorId: 'seliber-official',
    creatorName: OFFICIAL_STORE_NAME,
    creatorCountry: 'NG',
    isOfficial: true,
    title: 'Building a Profitable Shop in Lagos & Accra',
    author: 'Adaeze Okonkwo',
    description:
      'Practical playbook for small business owners launching retail or online stores in West Africa. Includes supplier checklists, pricing spreadsheets, Mobile Money and transfer flows, and delivery tips.',
    category: 'Business',
    format: 'PDF',
    pages: 142,
    filePath: 'official/books/lagos-accra-trade.pdf',
    fileSizeBytes: 5120000,
    coverPath: 'official/covers/business-westafrica.jpg',
    baseCurrency: 'NGN',
    basePriceMinor: 450000, // NGN 4,500
    commissionPercent: 35,
    status: 'approved',
    salesCount: 245,
    ratingAvg: 4.8,
    ratingCount: 41,
    featured: true,
  },
  {
    id: 'official-web-systems-guide',
    creatorId: 'seliber-official',
    creatorName: OFFICIAL_STORE_NAME,
    creatorCountry: 'NG',
    isOfficial: true,
    title: 'Practical Web Systems for Beginners',
    author: 'Tunde Adeyemi',
    description:
      'Learn how modern mobile web apps, APIs, cloud databases, and payment webhooks fit together using clear diagrams and plain English examples.',
    category: 'Technology',
    format: 'EPUB',
    pages: 214,
    filePath: 'official/books/practical-web-systems.epub',
    fileSizeBytes: 3980000,
    coverPath: 'official/covers/tech-systems.jpg',
    baseCurrency: 'NGN',
    basePriceMinor: 600000, // NGN 6,000
    commissionPercent: 30,
    status: 'approved',
    salesCount: 192,
    ratingAvg: 4.7,
    ratingCount: 29,
    featured: true,
  },
  {
    id: 'official-morning-grace',
    creatorId: 'seliber-official',
    creatorName: OFFICIAL_STORE_NAME,
    creatorCountry: 'GH',
    isOfficial: true,
    title: '30 Mornings of Quiet Strength',
    author: 'Abena Mensah',
    description:
      'A gentle thirty-day devotional filled with short reflections, scripture readings, and morning prayer prompts for busy students, parents, and professionals.',
    category: 'Faith',
    format: 'EPUB',
    pages: 96,
    filePath: 'official/books/30-mornings-quiet-strength.epub',
    fileSizeBytes: 1840000,
    coverPath: 'official/covers/faith-devotional.jpg',
    baseCurrency: 'GHS',
    basePriceMinor: 2500, // GHS 25
    commissionPercent: 30,
    status: 'approved',
    salesCount: 412,
    ratingAvg: 4.9,
    ratingCount: 83,
    featured: true,
  },
  {
    id: 'official-money-habits',
    creatorId: 'seliber-official',
    creatorName: OFFICIAL_STORE_NAME,
    creatorCountry: 'GH',
    isOfficial: true,
    title: 'Steady Money: Saving on a Real Salary',
    author: 'Yaw Owusu',
    description:
      'A straightforward starter guide to budgeting, building an emergency cushion, avoiding debt traps, and growing small monthly savings in cedis or naira.',
    category: 'Self-help',
    format: 'PDF',
    pages: 112,
    filePath: 'official/books/steady-money-habits.pdf',
    fileSizeBytes: 2450000,
    coverPath: 'official/covers/money-habits.jpg',
    baseCurrency: 'GHS',
    basePriceMinor: 0, // Free starter book!
    commissionPercent: 30,
    status: 'approved',
    salesCount: 530,
    ratingAvg: 4.8,
    ratingCount: 95,
    featured: false,
  },
  {
    id: 'official-harmattan-tales',
    creatorId: 'seliber-official',
    creatorName: OFFICIAL_STORE_NAME,
    creatorCountry: 'NG',
    isOfficial: true,
    title: 'Letters From the Harmattan Coast',
    author: 'Chidi Eze',
    description:
      'Nine interconnected short stories tracing friendship, migration, love, and ambition across coastal towns from Cape Coast to Victoria Island.',
    category: 'Fiction',
    format: 'EPUB',
    pages: 168,
    filePath: 'official/books/letters-harmattan-coast.epub',
    fileSizeBytes: 2110000,
    coverPath: 'official/covers/fiction-harmattan.jpg',
    baseCurrency: 'NGN',
    basePriceMinor: 300000, // NGN 3,000
    commissionPercent: 25,
    status: 'approved',
    salesCount: 164,
    ratingAvg: 4.7,
    ratingCount: 38,
    featured: false,
  },
];
