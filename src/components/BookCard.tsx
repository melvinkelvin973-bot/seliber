import React from 'react';
import { BookCover } from './BookCover';
import { convertPriceMinor, formatMoney } from '../lib/constants';
import type { BookRecord, Currency, ExchangeRateSetting } from '../lib/types';

interface BookCardProps {
  book: BookRecord;
  viewerCurrency: Currency;
  exchangeRate: ExchangeRateSetting;
  onSelect: (bookId: string) => void;
  layout?: 'grid' | 'row';
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  viewerCurrency,
  exchangeRate,
  onSelect,
  layout = 'grid',
}) => {
  const displayPriceMinor = convertPriceMinor(
    book.basePriceMinor,
    book.baseCurrency,
    viewerCurrency,
    exchangeRate
  );
  const priceLabel = formatMoney(displayPriceMinor, viewerCurrency);

  if (layout === 'row') {
    return (
      <button
        type="button"
        onClick={() => onSelect(book.id)}
        className="group flex w-full min-h-[88px] items-center gap-3.5 rounded-[14px] border border-[#DDE7E4] bg-white p-3 text-left transition-colors hover:border-[#0A7C66]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7C66]"
      >
        <div className="w-[62px] shrink-0">
          <BookCover coverPath={book.coverPath} title={book.title} author={book.author} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-[#4C6B64]">
            {book.category}
            <span aria-hidden="true"> · </span>
            {book.format}
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-[14px] font-semibold leading-snug text-[#0B2F29]">
            {book.title}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#4C6B64]">{book.author}</p>
        </div>
        <div className="shrink-0 pl-2 text-right">
          <p className="text-[14px] font-bold text-[#0A7C66] tabular-nums whitespace-nowrap">
            {priceLabel}
          </p>
          {book.salesCount > 0 ? (
            <p className="mt-0.5 text-[11px] text-[#647F79] tabular-nums whitespace-nowrap">
              {book.salesCount} sold
            </p>
          ) : null}
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(book.id)}
      className="group flex h-full w-full flex-col rounded-[14px] border border-[#DDE7E4] bg-white p-2.5 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#0A7C66]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7C66]"
    >
      <BookCover coverPath={book.coverPath} title={book.title} author={book.author} />
      <div className="mt-2.5 flex flex-1 flex-col">
        <p className="truncate text-[11px] text-[#4C6B64]">{book.author}</p>
        <h3 className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-snug text-[#0B2F29]">
          {book.title}
        </h3>
        <div className="mt-auto flex items-baseline justify-between gap-2 pt-2">
          <span className="text-[14px] font-bold text-[#0A7C66] tabular-nums whitespace-nowrap">
            {priceLabel}
          </span>
          <span className="text-[11px] text-[#647F79] whitespace-nowrap">{book.format}</span>
        </div>
      </div>
    </button>
  );
};
