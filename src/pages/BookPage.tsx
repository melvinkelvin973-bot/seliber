import React, { useState } from 'react';
import { ArrowLeft, Check, Download, Share2, Star } from 'lucide-react';
import { BookCover } from '../components/BookCover';
import { claimFreeBook, startPaystackCheckout } from '../lib/api';
import { convertPriceMinor, formatMoney } from '../lib/constants';
import { requestSecureDownloadLink } from '../lib/storage';
import type {
  BookRecord,
  Currency,
  ExchangeRateSetting,
  PurchaseRecord,
  UserProfile,
} from '../lib/types';

interface BookPageProps {
  book: BookRecord | null;
  loading: boolean;
  viewerCurrency: Currency;
  exchangeRate: ExchangeRateSetting;
  profile: UserProfile | null;
  alreadyPurchased: PurchaseRecord | null;
  onBack: () => void;
  onRequireAuth: () => void;
  onPurchaseComplete: () => void;
}

export const BookPage: React.FC<BookPageProps> = ({
  book,
  loading,
  viewerCurrency,
  exchangeRate,
  profile,
  alreadyPurchased,
  onBack,
  onRequireAuth,
  onPurchaseComplete,
}) => {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6">
        <div className="h-10 w-24 animate-pulse rounded-lg bg-[#E8F1EE]" />
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-[280px_1fr]">
          <div className="aspect-[3/4] w-full animate-pulse rounded-[14px] bg-[#E8F1EE]" />
          <div className="space-y-3">
            <div className="h-7 w-3/4 animate-pulse rounded bg-[#E8F1EE]" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-[#E8F1EE]" />
            <div className="h-24 w-full animate-pulse rounded bg-[#E8F1EE]" />
          </div>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-[#0B2F29]">Ebook not found</h1>
        <p className="mt-2 text-sm text-[#4C6B64]">
          This book may be waiting for review or has been removed.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 min-h-[46px] rounded-[12px] bg-[#0A7C66] px-6 text-sm font-semibold text-white hover:bg-[#0E9F83]"
        >
          Browse books
        </button>
      </div>
    );
  }

  const displayPriceMinor = convertPriceMinor(
    book.basePriceMinor,
    book.baseCurrency,
    viewerCurrency,
    exchangeRate
  );
  const priceLabel = formatMoney(displayPriceMinor, viewerCurrency);
  const isFree = book.basePriceMinor === 0;
  const isCreator = profile?.uid === book.creatorId;

  const handleBuy = async () => {
    setError('');
    setNotice('');

    if (!profile) {
      onRequireAuth();
      return;
    }

    setBusy(true);
    try {
      if (isFree) {
        await claimFreeBook(book, profile);
        setNotice('Added to your library! You can download it from My purchases anytime.');
        onPurchaseComplete();
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const refCode = params.get('ref') || undefined;
      const checkout = await startPaystackCheckout(book.id, refCode);
      window.location.href = checkout.authorizationUrl;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('functions/') || msg.includes('not-found') || msg.includes('internal')) {
        setError(
          'Live Paystack checkout requires deploying Cloud Functions with your Paystack secret keys. Follow the step-by-step instructions in DEPLOY.md.'
        );
      } else {
        setError(msg || 'Could not start checkout. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { url } = await requestSecureDownloadLink(book.id);
      window.location.href = url;
    } catch {
      setError(
        'Secure 10-minute download links are created by the getDownloadUrl Cloud Function. Deploy it using DEPLOY.md to activate live downloads.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = profile
      ? `${window.location.origin}/book/${book.id}?ref=${profile.affiliateCode}`
      : `${window.location.origin}/book/${book.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setNotice(
        profile
          ? 'Link copied! Full affiliate click and commission tracking launches in Phase 3.'
          : 'Book link copied. Sign in to get your personal link for Phase 3 affiliate earnings.'
      );
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setNotice(`Share link: ${shareUrl}`);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-12 pt-4">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] pr-3 text-sm font-medium text-[#3B5B55] hover:text-[#0B2F29]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[270px_1fr] md:items-start">
        <div className="mx-auto w-full max-w-[260px] md:mx-0 md:max-w-none">
          <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-3">
            <BookCover coverPath={book.coverPath} title={book.title} author={book.author} />
          </div>
        </div>

        <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-5 sm:p-6">
          <p className="text-xs font-medium text-[#4C6B64]">
            {book.category}
            <span aria-hidden="true"> · </span>
            {book.isOfficial ? 'Seliber Official' : book.creatorName}
          </p>
          <h1 className="mt-1.5 text-2xl font-bold leading-tight text-[#0B2F29]">
            {book.title}
          </h1>
          <p className="mt-1 text-sm text-[#4C6B64]">By {book.author}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-[#DDE7E4] py-3 text-xs text-[#3B5B55] tabular-nums">
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="h-3.5 w-3.5 fill-[#F5B731] text-[#F5B731]" aria-hidden="true" />
              {book.ratingCount > 0 ? `${book.ratingAvg.toFixed(1)} (${book.ratingCount})` : 'New'}
            </span>
            <span>{book.salesCount} buyers</span>
            <span>{book.format}</span>
            <span>{book.pages} pages</span>
          </div>

          <div className="mt-5">
            <p className="text-3xl font-bold text-[#0B2F29] tabular-nums">{priceLabel}</p>
            <p className="mt-0.5 text-xs text-[#647F79]">
              {isFree
                ? 'Instant free download after signing in'
                : viewerCurrency === 'GHS'
                  ? 'Pay with Mobile Money or card via Paystack'
                  : 'Pay with card, bank transfer, or USSD via Paystack'}
            </p>
          </div>

          <div className="mt-5 space-y-2.5">
            {alreadyPurchased || isCreator ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleDownload}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0A7C66] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0E9F83] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{busy ? 'Preparing link…' : `Download ${book.format}`}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleBuy}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0A7C66] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0E9F83] disabled:opacity-60"
              >
                <span>
                  {busy
                    ? 'Please wait…'
                    : isFree
                      ? 'Get free book'
                      : 'Buy now with Paystack'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] border border-[#DDE7E4] bg-white px-5 text-sm font-semibold text-[#0B2F29] transition-colors hover:bg-[#F7FAF9]"
            >
              {copied ? <Check className="h-4 w-4 text-[#0A7C66]" /> : <Share2 className="h-4 w-4 text-[#0A7C66]" />}
              <span>
                {copied ? 'Link copied' : `Share and earn ${book.commissionPercent}%`}
              </span>
            </button>
          </div>

          {notice ? (
            <p className="mt-4 rounded-[10px] border border-[#CBE4DD] bg-[#F1F8F6] px-3.5 py-2.5 text-xs text-[#0B2F29]">
              {notice}
            </p>
          ) : null}

          {error ? (
            <p className="mt-4 rounded-[10px] border border-[#F2C6C6] bg-[#FDF2F2] px-3.5 py-2.5 text-xs text-[#8C2F2F]">
              {error}
            </p>
          ) : null}

          <div className="mt-6 border-t border-[#DDE7E4] pt-5">
            <h2 className="text-sm font-bold text-[#0B2F29]">About this book</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#3B5B55]">
              {book.description}
            </p>
          </div>

          <div className="mt-6 border-t border-[#DDE7E4] pt-5">
            <h2 className="text-sm font-bold text-[#0B2F29]">Reviews from verified buyers</h2>
            <p className="mt-1.5 text-xs text-[#647F79]">
              Verified buyer ratings and reviews unlock in Phase 4.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
