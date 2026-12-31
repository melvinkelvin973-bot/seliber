/**
 * Seliber Phase 1 Cloud Functions (Firebase Functions v2)
 *
 * All money math, Paystack checkout, HMAC SHA512 webhook verification,
 * exchange-rate syncing, admin custom claims, and 10-minute signed downloads
 * run strictly here on the server — never in the browser.
 */
import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { createSignedDownloadUrl } from './storage';

admin.initializeApp();

// Matches the dedicated Firestore database ID created for Seliber.
const DATABASE_ID = 'ai-studio-71a943bb-a4a4-498d-8fa9-2675c2a4e173';
const db = getFirestore(DATABASE_ID);

const ADMIN_EMAIL = 'melvinkelvin973@gmail.com';

// Separate Paystack secrets per country (configured via Firebase CLI secrets — never committed).
const PAYSTACK_SECRET_GH = defineSecret('PAYSTACK_SECRET_GH');
const PAYSTACK_SECRET_NG = defineSecret('PAYSTACK_SECRET_NG');

type Country = 'GH' | 'NG';
type Currency = 'GHS' | 'NGN';

interface ExchangeRateDoc {
  baseRateNgnPerGhs: number;
  manualOverrideEnabled: boolean;
  manualRateNgnPerGhs?: number;
  safetyMarginPercent: number;
}

interface CountrySettingDoc {
  country: Country;
  currency: Currency;
  platformFeePercent: number;
  platformFeeFlatMinor: number;
  minPaidPriceMinor: number;
  minWithdrawalMinor: number;
}

const DEFAULT_RATE_NGN_PER_GHS = 105; // Safe fallback only until first API fetch succeeds

const DEFAULT_COUNTRY_SETTINGS: Record<Country, CountrySettingDoc> = {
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

function requireAdmin(auth: { uid: string; token: Record<string, unknown> } | undefined) {
  if (!auth || auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Admin access required.');
  }
}

function getEffectiveRate(rateDoc: ExchangeRateDoc | null): number {
  const base =
    rateDoc?.manualOverrideEnabled && rateDoc.manualRateNgnPerGhs && rateDoc.manualRateNgnPerGhs > 0
      ? rateDoc.manualRateNgnPerGhs
      : rateDoc?.baseRateNgnPerGhs && rateDoc.baseRateNgnPerGhs > 0
        ? rateDoc.baseRateNgnPerGhs
        : DEFAULT_RATE_NGN_PER_GHS;
  return base;
}

/**
 * Converts a price in minor units (pesewas or kobo) into the buyer's currency,
 * applying the safety margin and rounding neatly (nearest GHS 1 or NGN 50).
 */
function convertMinorPrice(
  amountMinor: number,
  fromCurrency: Currency,
  toCurrency: Currency,
  rateNgnPerGhs: number,
  safetyMarginPercent: number
): number {
  if (amountMinor <= 0) return 0;
  if (fromCurrency === toCurrency) return amountMinor;

  const marginFactor = 1 + Math.max(0, safetyMarginPercent) / 100;
  const fromMajor = amountMinor / 100;

  if (fromCurrency === 'GHS' && toCurrency === 'NGN') {
    const convertedNgn = fromMajor * rateNgnPerGhs * marginFactor;
    const roundedNgn = Math.max(50, Math.round(convertedNgn / 50) * 50);
    return roundedNgn * 100;
  }

  // NGN -> GHS
  const convertedGhs = (fromMajor / rateNgnPerGhs) * marginFactor;
  const roundedGhs = Math.max(1, Math.round(convertedGhs));
  return roundedGhs * 100;
}

/**
 * 1. Set admin custom claim for ADMIN_EMAIL (melvinkelvin973@gmail.com).
 * Call once after the admin signs in, and it safely grants admin: true only to the verified admin email.
 */
export const syncAdminClaim = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in first.');
  }
  const email = String(request.auth.token.email || '').toLowerCase();
  const verified = request.auth.token.email_verified === true;

  if (email !== ADMIN_EMAIL.toLowerCase() || !verified) {
    throw new HttpsError('permission-denied', 'Not authorized.');
  }

  await admin.auth().setCustomUserClaims(request.auth.uid, { admin: true });
  await db.collection('admins').doc(request.auth.uid).set(
    { email, grantedAt: FieldValue.serverTimestamp() },
    { merge: true }
  );

  return { granted: true };
});

/**
 * 2. Scheduled hourly exchange-rate fetcher (GHS -> NGN).
 * Preserves last saved rate if the external API fails.
 */
export const updateExchangeRate = onSchedule('every 1 hours', async () => {
  const ref = db.collection('settings').doc('exchangeRate');
  const snap = await ref.get();
  const current = snap.exists ? (snap.data() as ExchangeRateDoc) : null;

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/GHS');
    if (!res.ok) {
      throw new Error(`Exchange API returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as { rates?: { NGN?: number } };
    const ngnRate = json?.rates?.NGN;
    if (typeof ngnRate !== 'number' || !Number.isFinite(ngnRate) || ngnRate <= 0) {
      throw new Error('Invalid NGN rate returned from exchange API.');
    }

    await ref.set(
      {
        baseRateNgnPerGhs: Number(ngnRate.toFixed(4)),
        manualOverrideEnabled: current?.manualOverrideEnabled ?? false,
        ...(current?.manualRateNgnPerGhs ? { manualRateNgnPerGhs: current.manualRateNgnPerGhs } : {}),
        safetyMarginPercent: current?.safetyMarginPercent ?? 3,
        source: 'open.er-api.com',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`Updated GHS/NGN rate: ${ngnRate}`);
  } catch (err) {
    // Keep using the last saved rate if the fetch fails.
    console.error('Exchange rate fetch failed — keeping previous saved rate:', err);
  }
});

/**
 * 3. Initialize a Paystack checkout session for the BUYER's country & currency.
 * Freezes base price, buyer paid amount, exchange rate, and exact fee splits in /orders.
 */
export const initPaystackCheckout = onCall(
  { secrets: [PAYSTACK_SECRET_GH, PAYSTACK_SECRET_NG] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Please sign in to buy this book.');
    }

    const { bookId, callbackUrl, affiliateCode } = request.data as {
      bookId?: string;
      callbackUrl?: string;
      affiliateCode?: string;
    };

    if (!bookId || typeof bookId !== 'string') {
      throw new HttpsError('invalid-argument', 'Missing bookId.');
    }

    const [userSnap, bookSnap, rateSnap] = await Promise.all([
      db.collection('users').doc(request.auth.uid).get(),
      db.collection('books').doc(bookId).get(),
      db.collection('settings').doc('exchangeRate').get(),
    ]);

    if (!userSnap.exists) {
      throw new HttpsError('failed-precondition', 'Complete your country and city setup before buying.');
    }
    if (!bookSnap.exists || bookSnap.data()?.status !== 'approved') {
      throw new HttpsError('not-found', 'This book is not available for purchase.');
    }

    const user = userSnap.data()!;
    const book = bookSnap.data()!;
    const buyerCountry = user.country as Country;
    const buyerCurrency = user.currency as Currency;
    const baseCurrency = book.baseCurrency as Currency;
    const creatorCountry = book.creatorCountry as Country;
    const basePriceMinor = Number(book.basePriceMinor || 0);

    if (basePriceMinor <= 0) {
      throw new HttpsError('invalid-argument', 'This book is free. Use the free claim button instead.');
    }

    const creatorSettingSnap = await db.collection('settings').doc(creatorCountry).get();
    const creatorSetting = creatorSettingSnap.exists
      ? (creatorSettingSnap.data() as CountrySettingDoc)
      : DEFAULT_COUNTRY_SETTINGS[creatorCountry];

    const rateDoc = rateSnap.exists ? (rateSnap.data() as ExchangeRateDoc) : null;
    const rateUsed = getEffectiveRate(rateDoc);
    const marginPercent = rateDoc?.safetyMarginPercent ?? 3;

    const paidAmountMinor = convertMinorPrice(
      basePriceMinor,
      baseCurrency,
      buyerCurrency,
      rateUsed,
      marginPercent
    );

    // Split math is always calculated in the CREATOR's (base) currency in integer minor units.
    const platformFeeMinor =
      Math.round(basePriceMinor * (creatorSetting.platformFeePercent / 100)) +
      creatorSetting.platformFeeFlatMinor;

    const commissionPercent = Number(book.commissionPercent || 30);
    const cleanRefCode =
      typeof affiliateCode === 'string' && /^[a-zA-Z0-9_-]{4,24}$/.test(affiliateCode)
        ? affiliateCode
        : '';

    const hasValidAffiliate = cleanRefCode.length > 0 && cleanRefCode !== user.affiliateCode;
    const affiliateShareBaseMinor = hasValidAffiliate
      ? Math.round(basePriceMinor * (commissionPercent / 100))
      : 0;
    const creatorShareBaseMinor = Math.max(0, basePriceMinor - platformFeeMinor - affiliateShareBaseMinor);

    const orderRef = db.collection('orders').doc();
    const reference = `SLB-${buyerCountry}-${orderRef.id}`;

    const paystackSecret =
      buyerCountry === 'GH' ? PAYSTACK_SECRET_GH.value() : PAYSTACK_SECRET_NG.value();

    if (!paystackSecret) {
      throw new HttpsError('failed-precondition', `Paystack secret for ${buyerCountry} is not configured.`);
    }

    // Create the pending order with all numbers frozen BEFORE calling Paystack.
    await orderRef.set({
      buyerId: request.auth.uid,
      buyerCountry,
      buyerCurrency,
      bookId,
      bookTitle: book.title,
      creatorId: book.creatorId,
      baseCurrency,
      basePriceMinor,
      paidCurrency: buyerCurrency,
      paidAmountMinor,
      exchangeRateUsed: rateUsed,
      platformFeeMinor,
      affiliateCommissionPercent: commissionPercent,
      affiliateShareBaseMinor,
      affiliateSharePaidMinor: 0,
      creatorShareBaseMinor,
      status: 'pending',
      paymentProvider: 'paystack',
      paystackReference: reference,
      ...(cleanRefCode ? { affiliateCode: cleanRefCode } : {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: user.email,
        amount: paidAmountMinor,
        currency: buyerCurrency,
        reference,
        callback_url: callbackUrl,
        channels:
          buyerCountry === 'GH'
            ? ['card', 'mobile_money']
            : ['card', 'bank_transfer', 'ussd'],
        metadata: {
          orderId: orderRef.id,
          bookId,
          buyerId: request.auth.uid,
          buyerCountry,
        },
      }),
    });

    const paystackData = (await paystackRes.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; access_code?: string; reference?: string };
    };

    if (!paystackRes.ok || !paystackData.status || !paystackData.data?.authorization_url) {
      await orderRef.update({ status: 'failed', updatedAt: FieldValue.serverTimestamp() });
      throw new HttpsError('internal', paystackData.message || 'Could not start Paystack checkout.');
    }

    return {
      orderId: orderRef.id,
      reference,
      authorizationUrl: paystackData.data.authorization_url,
      paidCurrency: buyerCurrency,
      paidAmountMinor,
    };
  }
);

async function handlePaystackWebhook(
  country: Country,
  secretKey: string,
  req: {
    method: string;
    headers: Record<string, string | string[] | undefined>;
    rawBody: Buffer;
    body: { event?: string; data?: { reference?: string; amount?: number; currency?: string; metadata?: { orderId?: string } } };
  },
  res: { status: (code: number) => { send: (body: string) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed');
    return;
  }

  // Verify HMAC SHA512 signature strictly against the raw request bytes.
  const signatureHeader = req.headers['x-paystack-signature'];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const expectedHash = crypto.createHmac('sha512', secretKey).update(req.rawBody).digest('hex');

  if (!signature || signature !== expectedHash) {
    res.status(401).send('Invalid signature');
    return;
  }

  const event = req.body;
  if (event?.event !== 'charge.success' || !event.data?.reference) {
    res.status(200).send('Ignored');
    return;
  }

  const reference = event.data.reference;
  const paidAmount = Number(event.data.amount);
  const paidCurrency = String(event.data.currency || '').toUpperCase();
  const expectedCurrency: Currency = country === 'GH' ? 'GHS' : 'NGN';

  if (paidCurrency !== expectedCurrency) {
    res.status(400).send('Currency mismatch');
    return;
  }

  const ordersQuery = await db
    .collection('orders')
    .where('paystackReference', '==', reference)
    .limit(1)
    .get();

  if (ordersQuery.empty) {
    res.status(404).send('Order not found');
    return;
  }

  const orderDocRef = ordersQuery.docs[0].ref;

  await db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderDocRef);
    const order = orderSnap.data();
    if (!order) return;

    // Idempotency guard: never process the same webhook twice.
    if (order.status === 'paid') return;

    if (order.buyerCountry !== country || order.paidCurrency !== paidCurrency || order.paidAmountMinor !== paidAmount) {
      throw new Error('Paid amount or currency does not match order.');
    }

    const bookRef = db.collection('books').doc(order.bookId);
    const bookSnap = await tx.get(bookRef);
    const book = bookSnap.data();
    if (!book) throw new Error('Book missing for order.');

    tx.update(orderDocRef, {
      status: 'paid',
      updatedAt: FieldValue.serverTimestamp(),
    });

    const purchaseRef = db.collection('purchases').doc(`${order.buyerId}_${order.bookId}`);
    tx.set(purchaseRef, {
      buyerId: order.buyerId,
      bookId: order.bookId,
      orderId: orderDocRef.id,
      bookTitle: book.title,
      bookAuthor: book.author,
      bookFormat: book.format,
      coverPath: book.coverPath,
      filePath: book.filePath,
      creatorName: book.creatorName,
      paidCurrency: order.paidCurrency,
      paidAmountMinor: order.paidAmountMinor,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.update(bookRef, {
      salesCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  res.status(200).send('OK');
}

export const paystackWebhookGH = onRequest({ secrets: [PAYSTACK_SECRET_GH] }, async (req, res) => {
  try {
    await handlePaystackWebhook('GH', PAYSTACK_SECRET_GH.value(), req, res);
  } catch (err) {
    console.error('GH webhook error:', err);
    res.status(500).send('Webhook processing failed');
  }
});

export const paystackWebhookNG = onRequest({ secrets: [PAYSTACK_SECRET_NG] }, async (req, res) => {
  try {
    await handlePaystackWebhook('NG', PAYSTACK_SECRET_NG.value(), req, res);
  } catch (err) {
    console.error('NG webhook error:', err);
    res.status(500).send('Webhook processing failed');
  }
});

/**
 * 4. Generate a 10-minute signed download URL ONLY for buyers, the book creator, or admin.
 */
export const getDownloadUrl = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in to download this book.');
  }

  const { bookId } = request.data as { bookId?: string };
  if (!bookId || typeof bookId !== 'string') {
    throw new HttpsError('invalid-argument', 'Missing bookId.');
  }

  const bookSnap = await db.collection('books').doc(bookId).get();
  if (!bookSnap.exists) {
    throw new HttpsError('not-found', 'Book not found.');
  }
  const book = bookSnap.data()!;
  const uid = request.auth.uid;
  const isAdmin = request.auth.token.admin === true;
  const isCreator = book.creatorId === uid;

  if (!isAdmin && !isCreator) {
    const purchaseSnap = await db
      .collection('purchases')
      .where('buyerId', '==', uid)
      .where('bookId', '==', bookId)
      .limit(1)
      .get();

    if (purchaseSnap.empty) {
      throw new HttpsError('permission-denied', 'You need to buy this book before downloading it.');
    }
  }

  return createSignedDownloadUrl(book.filePath);
});

/**
 * 5. Admin server endpoints — every one verifies the server-side admin custom claim.
 */
export const adminApproveBook = onCall(async (request) => {
  requireAdmin(request.auth);
  const { bookId, status } = request.data as { bookId?: string; status?: 'approved' | 'removed' | 'unpublished' };
  if (!bookId || !status || !['approved', 'removed', 'unpublished'].includes(status)) {
    throw new HttpsError('invalid-argument', 'Invalid bookId or status.');
  }
  await db.collection('books').doc(bookId).update({
    status,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const adminChangeUserCountry = onCall(async (request) => {
  requireAdmin(request.auth);
  const { userId, country, city } = request.data as { userId?: string; country?: Country; city?: string };
  if (!userId || !country || !['GH', 'NG'].includes(country)) {
    throw new HttpsError('invalid-argument', 'Provide a valid userId and country (GH or NG).');
  }
  const currency: Currency = country === 'GH' ? 'GHS' : 'NGN';
  await db.collection('users').doc(userId).update({
    country,
    currency,
    ...(city ? { city } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
});
