import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { BookCard } from '../components/BookCard';
import { CATEGORIES } from '../lib/constants';
import type { BookCategory, BookRecord, Currency, ExchangeRateSetting } from '../lib/types';

interface HomePageProps {
  books: BookRecord[];
  loading: boolean;
  error: string;
  viewerCurrency: Currency;
  exchangeRate: ExchangeRateSetting;
  isPreviewCatalog: boolean;
  signedIn: boolean;
  onSelectBook: (bookId: string) => void;
  onSwitchPreviewCurrency: (currency: Currency) => void;
  onRetry: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  books,
  loading,
  error,
  viewerCurrency,
  exchangeRate,
  isPreviewCatalog,
  signedIn,
  onSelectBook,
  onSwitchPreviewCurrency,
  onRetry,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | BookCategory>('All');

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      const matchesCategory = category === 'All' || b.category === category;
      const matchesQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [books, category, search]);

  const bestsellers = useMemo(() => {
    return [...filteredBooks]
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 8);
  }, [filteredBooks]);

  const newReleases = useMemo(() => {
    return [...filteredBooks].reverse();
  }, [filteredBooks]);

  return (
    <div className="mx-auto max-w-5xl space-y-7 px-4 pb-10 pt-5">
      {/* Compact Storefront Intro & Search */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0B2F29] sm:text-3xl">
              Ebooks for Ghana &amp; Nigeria
            </h1>
            <p className="mt-1 text-sm text-[#4C6B64]">
              PDF and EPUB guides from creators across both countries. Pay securely in{' '}
              {viewerCurrency === 'GHS' ? 'Ghana cedis' : 'Nigerian naira'}.
            </p>
          </div>

          {/* Only shown when signed out so visitors can preview GHS or NGN before creating an account */}
          {!signedIn ? (
            <div className="inline-flex shrink-0 items-center rounded-[12px] border border-[#DDE7E4] bg-white p-1">
              <button
                type="button"
                onClick={() => onSwitchPreviewCurrency('GHS')}
                className={`min-h-[36px] rounded-[8px] px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewerCurrency === 'GHS'
                    ? 'bg-[#0A7C66] text-white'
                    : 'text-[#4C6B64] hover:text-[#0B2F29]'
                }`}
              >
                Ghana (GHS)
              </button>
              <button
                type="button"
                onClick={() => onSwitchPreviewCurrency('NGN')}
                className={`min-h-[36px] rounded-[8px] px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewerCurrency === 'NGN'
                    ? 'bg-[#0A7C66] text-white'
                    : 'text-[#4C6B64] hover:text-[#0B2F29]'
                }`}
              >
                Nigeria (NGN)
              </button>
            </div>
          ) : null}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647F79]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ebooks, authors, or topics"
            aria-label="Search ebooks"
            className="min-h-[48px] w-full rounded-[14px] border border-[#DDE7E4] bg-white pl-11 pr-11 text-sm text-[#0B2F29] placeholder:text-[#78928C] focus:border-[#0A7C66] focus:outline-none"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-lg text-[#647F79] hover:bg-[#F7FAF9]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Interactive Category Buttons */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-[12px] border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#0A7C66] bg-[#0A7C66] text-white'
                    : 'border-[#DDE7E4] bg-white text-[#3B5B55] hover:border-[#0A7C66]/40 hover:text-[#0B2F29]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </section>

      {error ? (
        <div className="rounded-[14px] border border-[#F2C6C6] bg-[#FDF2F2] p-5 text-center">
          <p className="text-sm font-medium text-[#8C2F2F]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 min-h-[44px] rounded-[12px] bg-[#0A7C66] px-5 text-sm font-semibold text-white hover:bg-[#0E9F83]"
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="animate-pulse rounded-[14px] border border-[#DDE7E4] bg-white p-2.5"
            >
              <div className="aspect-[3/4] w-full rounded-[10px] bg-[#E8F1EE]" />
              <div className="mt-3 h-3 w-1/2 rounded bg-[#E8F1EE]" />
              <div className="mt-2 h-4 w-4/5 rounded bg-[#E8F1EE]" />
              <div className="mt-3 h-4 w-1/3 rounded bg-[#E8F1EE]" />
            </div>
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="rounded-[14px] border border-[#DDE7E4] bg-white px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-[#0B2F29]">No matching ebooks</h2>
          <p className="mt-1 text-sm text-[#4C6B64]">
            Try a different search word or switch back to all categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
            }}
            className="mt-4 min-h-[44px] rounded-[12px] border border-[#DDE7E4] px-5 text-sm font-semibold text-[#0B2F29] hover:bg-[#F7FAF9]"
          >
            Show all ebooks
          </button>
        </div>
      ) : (
        <>
          {/* Bestsellers row */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-[#0B2F29]">Bestsellers</h2>
              <span className="text-xs text-[#647F79] tabular-nums">
                {bestsellers.length} {bestsellers.length === 1 ? 'book' : 'books'}
              </span>
            </div>

            <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 md:grid-cols-4">
              {bestsellers.slice(0, 4).map((book) => (
                <div key={book.id} className="w-[162px] shrink-0 sm:w-auto">
                  <BookCard
                    book={book}
                    viewerCurrency={viewerCurrency}
                    exchangeRate={exchangeRate}
                    onSelect={onSelectBook}
                    layout="grid"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* New releases list */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-[#0B2F29]">New releases</h2>
              {isPreviewCatalog ? (
                <span className="text-xs text-[#647F79]">Official starter catalog</span>
              ) : null}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {newReleases.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  viewerCurrency={viewerCurrency}
                  exchangeRate={exchangeRate}
                  onSelect={onSelectBook}
                  layout="row"
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
