import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_COUNTRY_SETTINGS,
  DEFAULT_EXCHANGE_RATE,
  STARTER_OFFICIAL_BOOKS,
} from './constants';
import type {
  BookRecord,
  Country,
  CountrySetting,
  ExchangeRateSetting,
  OrderRecord,
  PurchaseRecord,
  UserProfile,
} from './types';

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>
): Promise<UserProfile> {
  const path = `users/${profile.uid}`;
  const cleanPayload: Record<string, unknown> = {
    uid: profile.uid,
    email: profile.email,
    displayName: profile.displayName.trim().slice(0, 80),
    country: profile.country,
    city: profile.city.trim().slice(0, 80),
    currency: profile.currency,
    affiliateCode: profile.affiliateCode,
    plan: 'free',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (profile.photoURL) {
    cleanPayload.photoURL = profile.photoURL.slice(0, 500);
  }
  try {
    await setDoc(doc(db, 'users', profile.uid), cleanPayload);
    return { ...profile, plan: 'free' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserCityAndName(
  uid: string,
  displayName: string,
  city: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 80),
      city: city.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchStoreSettings(): Promise<{
  countrySettings: Record<Country, CountrySetting>;
  exchangeRate: ExchangeRateSetting;
}> {
  const path = 'settings';
  try {
    const snap = await getDocs(query(collection(db, 'settings'), limit(10)));
    const countrySettings: Record<Country, CountrySetting> = {
      GH: { ...DEFAULT_COUNTRY_SETTINGS.GH },
      NG: { ...DEFAULT_COUNTRY_SETTINGS.NG },
    };
    let exchangeRate: ExchangeRateSetting = { ...DEFAULT_EXCHANGE_RATE };

    snap.docs.forEach((d) => {
      if (d.id === 'GH') countrySettings.GH = d.data() as CountrySetting;
      if (d.id === 'NG') countrySettings.NG = d.data() as CountrySetting;
      if (d.id === 'exchangeRate') exchangeRate = d.data() as ExchangeRateSetting;
    });

    return { countrySettings, exchangeRate };
  } catch {
    // Gracefully fall back to starting defaults if settings docs are not seeded yet.
    return {
      countrySettings: {
        GH: { ...DEFAULT_COUNTRY_SETTINGS.GH },
        NG: { ...DEFAULT_COUNTRY_SETTINGS.NG },
      },
      exchangeRate: { ...DEFAULT_EXCHANGE_RATE },
    };
  }
}

export async function fetchApprovedBooks(): Promise<BookRecord[]> {
  const path = 'books';
  try {
    const q = query(
      collection(db, 'books'),
      where('status', '==', 'approved'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<BookRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBookById(bookId: string): Promise<BookRecord | null> {
  const path = `books/${bookId}`;
  try {
    const snap = await getDoc(doc(db, 'books', bookId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as Omit<BookRecord, 'id'>), id: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCreatorBooks(creatorId: string): Promise<BookRecord[]> {
  const path = 'books';
  try {
    const q = query(
      collection(db, 'books'),
      where('creatorId', '==', creatorId),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<BookRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllBooksForAdmin(): Promise<BookRecord[]> {
  const path = 'books';
  try {
    const q = query(collection(db, 'books'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<BookRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBookRecord(
  bookId: string,
  payload: Omit<BookRecord, 'id' | 'salesCount' | 'ratingAvg' | 'ratingCount' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `books/${bookId}`;
  try {
    await setDoc(doc(db, 'books', bookId), {
      creatorId: payload.creatorId,
      creatorName: payload.creatorName.trim().slice(0, 80),
      creatorCountry: payload.creatorCountry,
      isOfficial: payload.isOfficial,
      title: payload.title.trim().slice(0, 120),
      author: payload.author.trim().slice(0, 80),
      description: payload.description.trim().slice(0, 2000),
      category: payload.category,
      format: payload.format,
      pages: Math.max(1, Math.min(5000, Math.round(payload.pages))),
      filePath: payload.filePath.slice(0, 300),
      fileSizeBytes: Math.max(0, Math.round(payload.fileSizeBytes)),
      coverPath: payload.coverPath.slice(0, 300),
      baseCurrency: payload.baseCurrency,
      basePriceMinor: Math.max(0, Math.round(payload.basePriceMinor)),
      commissionPercent: Math.max(10, Math.min(50, Math.round(payload.commissionPercent))),
      status: payload.status,
      salesCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      featured: payload.featured,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookRecord(
  bookId: string,
  existing: BookRecord,
  patch: Partial<
    Pick<
      BookRecord,
      | 'title'
      | 'author'
      | 'description'
      | 'category'
      | 'format'
      | 'pages'
      | 'filePath'
      | 'fileSizeBytes'
      | 'coverPath'
      | 'basePriceMinor'
      | 'commissionPercent'
      | 'status'
      | 'featured'
    >
  >
): Promise<void> {
  const path = `books/${bookId}`;
  try {
    await updateDoc(doc(db, 'books', bookId), {
      title: (patch.title ?? existing.title).trim().slice(0, 120),
      author: (patch.author ?? existing.author).trim().slice(0, 80),
      description: (patch.description ?? existing.description).trim().slice(0, 2000),
      category: patch.category ?? existing.category,
      format: patch.format ?? existing.format,
      pages: Math.max(1, Math.min(5000, Math.round(patch.pages ?? existing.pages))),
      filePath: (patch.filePath ?? existing.filePath).slice(0, 300),
      fileSizeBytes: Math.max(0, Math.round(patch.fileSizeBytes ?? existing.fileSizeBytes)),
      coverPath: (patch.coverPath ?? existing.coverPath).slice(0, 300),
      basePriceMinor: Math.max(0, Math.round(patch.basePriceMinor ?? existing.basePriceMinor)),
      commissionPercent: Math.max(
        10,
        Math.min(50, Math.round(patch.commissionPercent ?? existing.commissionPercent))
      ),
      status: patch.status ?? existing.status,
      ...(patch.featured !== undefined ? { featured: patch.featured } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetBookStatus(
  bookId: string,
  status: 'approved' | 'removed' | 'unpublished'
): Promise<void> {
  const path = `books/${bookId}`;
  try {
    await updateDoc(doc(db, 'books', bookId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteBook(bookId: string): Promise<void> {
  const path = `books/${bookId}`;
  try {
    await deleteDoc(doc(db, 'books', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserPurchases(uid: string): Promise<PurchaseRecord[]> {
  const path = 'purchases';
  try {
    const q = query(
      collection(db, 'purchases'),
      where('buyerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<PurchaseRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCreatorSales(creatorId: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, 'orders'),
      where('creatorId', '==', creatorId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<OrderRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function claimFreeBook(book: BookRecord, user: UserProfile): Promise<void> {
  if (book.basePriceMinor !== 0) {
    throw new Error('Only free books can be claimed without Paystack.');
  }
  const orderId = `free-${user.uid.slice(0, 8)}-${Date.now()}`;
  const purchaseId = `${user.uid}_${book.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      buyerId: user.uid,
      buyerCountry: user.country,
      buyerCurrency: user.currency,
      bookId: book.id,
      bookTitle: book.title,
      creatorId: book.creatorId,
      baseCurrency: book.baseCurrency,
      basePriceMinor: 0,
      paidCurrency: user.currency,
      paidAmountMinor: 0,
      exchangeRateUsed: 1,
      platformFeeMinor: 0,
      affiliateCommissionPercent: book.commissionPercent,
      affiliateShareBaseMinor: 0,
      affiliateSharePaidMinor: 0,
      creatorShareBaseMinor: 0,
      status: 'paid',
      paymentProvider: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'purchases', purchaseId), {
      buyerId: user.uid,
      bookId: book.id,
      orderId,
      bookTitle: book.title,
      bookAuthor: book.author,
      bookFormat: book.format,
      coverPath: book.coverPath,
      filePath: book.filePath,
      creatorName: book.creatorName,
      paidCurrency: user.currency,
      paidAmountMinor: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `purchases/${purchaseId}`);
  }
}

export async function startPaystackCheckout(bookId: string, affiliateCode?: string): Promise<{
  orderId: string;
  reference: string;
  authorizationUrl: string;
  paidCurrency: string;
  paidAmountMinor: number;
}> {
  const callable = httpsCallable<
    { bookId: string; callbackUrl: string; affiliateCode?: string },
    {
      orderId: string;
      reference: string;
      authorizationUrl: string;
      paidCurrency: string;
      paidAmountMinor: number;
    }
  >(functions, 'initPaystackCheckout');

  const res = await callable({
    bookId,
    callbackUrl: `${window.location.origin}/library`,
    ...(affiliateCode ? { affiliateCode } : {}),
  });
  return res.data;
}

export async function saveCountrySetting(setting: CountrySetting): Promise<void> {
  const path = `settings/${setting.country}`;
  try {
    await setDoc(doc(db, 'settings', setting.country), {
      country: setting.country,
      currency: setting.currency,
      platformFeePercent: Number(setting.platformFeePercent),
      platformFeeFlatMinor: Math.max(0, Math.round(setting.platformFeeFlatMinor)),
      minPaidPriceMinor: Math.max(0, Math.round(setting.minPaidPriceMinor)),
      minWithdrawalMinor: Math.max(0, Math.round(setting.minWithdrawalMinor)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveExchangeRateSetting(setting: ExchangeRateSetting): Promise<void> {
  const path = 'settings/exchangeRate';
  try {
    const payload: Record<string, unknown> = {
      baseRateNgnPerGhs: Number(setting.baseRateNgnPerGhs),
      manualOverrideEnabled: Boolean(setting.manualOverrideEnabled),
      safetyMarginPercent: Math.max(0, Math.min(25, Number(setting.safetyMarginPercent))),
      source: (setting.source || 'Updated by admin').slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (setting.manualRateNgnPerGhs && setting.manualRateNgnPerGhs > 0) {
      payload.manualRateNgnPerGhs = Number(setting.manualRateNgnPerGhs);
    }
    await setDoc(doc(db, 'settings', 'exchangeRate'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedStarterOfficialBooks(): Promise<number> {
  const batch = writeBatch(db);
  for (const book of STARTER_OFFICIAL_BOOKS) {
    const { id, ...rest } = book;
    batch.set(doc(db, 'books', id), {
      ...rest,
      salesCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'settings', 'GH'), {
    ...DEFAULT_COUNTRY_SETTINGS.GH,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'settings', 'NG'), {
    ...DEFAULT_COUNTRY_SETTINGS.NG,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'settings', 'exchangeRate'), {
    baseRateNgnPerGhs: DEFAULT_EXCHANGE_RATE.baseRateNgnPerGhs,
    manualOverrideEnabled: false,
    safetyMarginPercent: DEFAULT_EXCHANGE_RATE.safetyMarginPercent,
    source: 'Initial Seliber rate',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return STARTER_OFFICIAL_BOOKS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'books');
  }
}

export async function activateServerAdminClaim(): Promise<{ granted: boolean }> {
  const callable = httpsCallable<Record<string, never>, { granted: boolean }>(
    functions,
    'syncAdminClaim'
  );
  const res = await callable({});
  return res.data;
}
