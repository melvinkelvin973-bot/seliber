import React, { useEffect, useState } from 'react';
import { Check, Copy, Edit3, EyeOff, Plus, Store, UploadCloud } from 'lucide-react';
import { BookCover } from '../components/BookCover';
import {
  createBookRecord,
  fetchCreatorBooks,
  fetchCreatorSales,
  updateBookRecord,
} from '../lib/api';
import {
  CATEGORIES,
  calculateCreatorSplit,
  formatMoney,
  MAX_BOOK_FILE_BYTES,
  MAX_COVER_FILE_BYTES,
} from '../lib/constants';
import { uploadCoverFile, uploadEbookFile } from '../lib/storage';
import type {
  BookCategory,
  BookFormat,
  BookRecord,
  CountrySetting,
  OrderRecord,
  UserProfile,
} from '../lib/types';

interface CreatorDashboardProps {
  profile: UserProfile | null;
  countrySetting: CountrySetting;
  onOpenAuth: () => void;
  onSelectBook: (bookId: string) => void;
  onBooksChanged: () => void;
}

const BOOK_CATEGORIES = CATEGORIES.filter((c): c is BookCategory => c !== 'All');

export const CreatorDashboard: React.FC<CreatorDashboardProps> = ({
  profile,
  countrySetting,
  onOpenAuth,
  onSelectBook,
  onBooksChanged,
}) => {
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [sales, setSales] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingBook, setEditingBook] = useState<BookRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BookCategory>('Business');
  const [format, setFormat] = useState<BookFormat>('PDF');
  const [pages, setPages] = useState('80');
  const [priceMajor, setPriceMajor] = useState('25');
  const [commissionPercent, setCommissionPercent] = useState('30');
  const [ebookFile, setEbookFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadCreatorData = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [myBooks, mySales] = await Promise.all([
        fetchCreatorBooks(profile.uid),
        fetchCreatorSales(profile.uid),
      ]);
      setBooks(myBooks);
      setSales(mySales.filter((o) => o.status === 'paid'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your creator books.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) {
      void loadCreatorData();
    }
  }, [profile?.uid]);

  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[14px] border border-[#DDE7E4] bg-white text-[#0A7C66]">
          <Store className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-[#0B2F29]">Creator dashboard</h1>
        <p className="mt-2 text-sm text-[#4C6B64]">
          Upload PDF or EPUB ebooks, set your price in cedis or naira, and earn from every sale.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 min-h-[46px] rounded-[12px] bg-[#0A7C66] px-6 text-sm font-semibold text-white hover:bg-[#0E9F83]"
        >
          Sign in to start selling
        </button>
      </div>
    );
  }

  const resetForm = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor(profile.displayName);
    setDescription('');
    setCategory('Business');
    setFormat('PDF');
    setPages('80');
    setPriceMajor(profile.country === 'GH' ? '30' : '3000');
    setCommissionPercent('30');
    setEbookFile(null);
    setCoverFile(null);
    setError('');
  };

  const openCreateForm = () => {
    resetForm();
    setNotice('');
    setShowForm(true);
  };

  const openEditForm = (book: BookRecord) => {
    setEditingBook(book);
    setTitle(book.title);
    setAuthor(book.author);
    setDescription(book.description);
    setCategory(book.category);
    setFormat(book.format);
    setPages(String(book.pages));
    setPriceMajor(String(book.basePriceMinor / 100));
    setCommissionPercent(String(book.commissionPercent));
    setEbookFile(null);
    setCoverFile(null);
    setError('');
    setNotice('');
    setShowForm(true);
  };

  const parsedPriceMinor = Math.max(0, Math.round((Number(priceMajor) || 0) * 100));
  const parsedCommission = Math.max(10, Math.min(50, Math.round(Number(commissionPercent) || 30)));
  const directSplit = calculateCreatorSplit(parsedPriceMinor, parsedCommission, countrySetting, false);
  const affiliateSplit = calculateCreatorSplit(parsedPriceMinor, parsedCommission, countrySetting, true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (parsedPriceMinor > 0 && parsedPriceMinor < countrySetting.minPaidPriceMinor) {
      setError(
        `Paid books must cost at least ${formatMoney(countrySetting.minPaidPriceMinor, profile.currency)}, or set price to 0 for a free book.`
      );
      return;
    }
    if (!editingBook && (!ebookFile || !coverFile)) {
      setError('Please choose both an ebook file (PDF/EPUB) and a cover image (JPG/PNG).');
      return;
    }
    if (ebookFile && ebookFile.size > MAX_BOOK_FILE_BYTES) {
      setError('Ebook file must be 50 MB or smaller.');
      return;
    }
    if (coverFile && coverFile.size > MAX_COVER_FILE_BYTES) {
      setError('Cover image must be 2 MB or smaller.');
      return;
    }

    setBusy(true);
    try {
      let nextFilePath = editingBook?.filePath || '';
      let nextFileSize = editingBook?.fileSizeBytes || 0;
      let nextFormat: BookFormat = editingBook?.format || format;
      let nextCoverPath = editingBook?.coverPath || '';

      if (ebookFile) {
        const uploadedBook = await uploadEbookFile(ebookFile, `books/${profile.uid}`);
        nextFilePath = uploadedBook.path;
        nextFileSize = uploadedBook.sizeBytes;
        nextFormat = uploadedBook.format;
      }

      if (coverFile) {
        const uploadedCover = await uploadCoverFile(coverFile, `covers/${profile.uid}`);
        nextCoverPath = uploadedCover.path;
      }

      if (editingBook) {
        await updateBookRecord(editingBook.id, editingBook, {
          title,
          author,
          description,
          category,
          format: nextFormat,
          pages: Number(pages) || 1,
          filePath: nextFilePath,
          fileSizeBytes: nextFileSize,
          coverPath: nextCoverPath,
          basePriceMinor: parsedPriceMinor,
          commissionPercent: parsedCommission,
          status: editingBook.status === 'unpublished' ? 'unpublished' : 'pending',
        });
        setNotice('Book updated. Changes are saved and ready for review.');
      } else {
        const newBookId = `book-${profile.uid.slice(0, 6)}-${Date.now()}`;
        await createBookRecord(newBookId, {
          creatorId: profile.uid,
          creatorName: profile.displayName,
          creatorCountry: profile.country,
          isOfficial: false,
          title,
          author,
          description,
          category,
          format: nextFormat,
          pages: Number(pages) || 1,
          filePath: nextFilePath,
          fileSizeBytes: nextFileSize,
          coverPath: nextCoverPath,
          baseCurrency: profile.currency,
          basePriceMinor: parsedPriceMinor,
          commissionPercent: parsedCommission,
          status: 'pending',
          featured: false,
        });
        setNotice('Book submitted! It will appear in the store once an admin approves it.');
      }

      setShowForm(false);
      resetForm();
      await loadCreatorData();
      onBooksChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('storage/unauthorized') || msg.includes('storage/')) {
        setError(
          'Storage upload failed. Make sure Firebase Storage is enabled and storage.rules is deployed (see DEPLOY.md steps 2 and 4).'
        );
      } else {
        setError(msg || 'Could not save your book. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleUnpublish = async (book: BookRecord) => {
    setError('');
    setNotice('');
    try {
      const nextStatus = book.status === 'unpublished' ? 'pending' : 'unpublished';
      await updateBookRecord(book.id, book, { status: nextStatus });
      setNotice(
        nextStatus === 'unpublished'
          ? 'Book unpublished and hidden from the store.'
          : 'Book sent back for admin approval.'
      );
      await loadCreatorData();
      onBooksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update book status.');
    }
  };

  const handleCopyLink = async (bookId: string) => {
    const url = `${window.location.origin}/book/${bookId}?ref=${profile.affiliateCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(bookId);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setNotice(`Book link: ${url}`);
    }
  };

  const totalEarnedMinor = sales.reduce((sum, s) => sum + (s.creatorShareBaseMinor || 0), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pb-12 pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0B2F29]">Creator dashboard</h1>
          <p className="mt-1 text-sm text-[#4C6B64]">
            Prices are set in your currency ({profile.currency}). Buyers in both countries see your books automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-[12px] bg-[#0A7C66] px-5 text-sm font-semibold text-white hover:bg-[#0E9F83]"
        >
          <Plus className="h-4 w-4" />
          <span>Add new ebook</span>
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-4">
          <p className="text-[11px] text-[#647F79]">My books</p>
          <p className="mt-1 text-xl font-bold text-[#0B2F29] tabular-nums">{books.length}</p>
        </div>
        <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-4">
          <p className="text-[11px] text-[#647F79]">Paid sales</p>
          <p className="mt-1 text-xl font-bold text-[#0B2F29] tabular-nums">{sales.length}</p>
        </div>
        <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-4">
          <p className="text-[11px] text-[#647F79]">Total kept</p>
          <p className="mt-1 text-xl font-bold text-[#0A7C66] tabular-nums">
            {totalEarnedMinor === 0
              ? formatMoney(0, profile.currency).replace('Free', profile.currency === 'GHS' ? 'GHS 0' : '₦0')
              : formatMoney(totalEarnedMinor, profile.currency)}
          </p>
        </div>
      </div>

      {notice ? (
        <p className="rounded-[12px] border border-[#CBE4DD] bg-[#F1F8F6] px-4 py-3 text-xs text-[#0B2F29]">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-[12px] border border-[#F2C6C6] bg-[#FDF2F2] px-4 py-3 text-xs text-[#8C2F2F]">
          {error}
        </p>
      ) : null}

      {/* Create / Edit form */}
      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[14px] border border-[#DDE7E4] bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0B2F29]">
              {editingBook ? 'Edit ebook' : 'Upload a new ebook'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="min-h-[40px] rounded-[10px] px-3 text-xs font-semibold text-[#4C6B64] hover:bg-[#F7FAF9]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-title" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                Book title
              </label>
              <input
                id="bk-title"
                required
                minLength={2}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Example: Mastering WAEC Chemistry"
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bk-author" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                Author name
              </label>
              <input
                id="bk-author"
                required
                minLength={2}
                maxLength={80}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bk-desc" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
              Short description
            </label>
            <textarea
              id="bk-desc"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what readers will learn and who this book helps."
              className="w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] p-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="bk-cat" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                Category
              </label>
              <select
                id="bk-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as BookCategory)}
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              >
                {BOOK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bk-pages" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                Page count
              </label>
              <input
                id="bk-pages"
                type="number"
                min={1}
                max={5000}
                required
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] tabular-nums focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bk-price" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                Price ({profile.currency}) — 0 for free
              </label>
              <input
                id="bk-price"
                type="number"
                min={0}
                step="1"
                required
                value={priceMajor}
                onChange={(e) => setPriceMajor(e.target.value)}
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] tabular-nums focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bk-comm" className="mb-1.5 flex justify-between text-xs font-semibold text-[#0B2F29]">
              <span>Affiliate commission</span>
              <span className="text-[#0A7C66] tabular-nums">{parsedCommission}%</span>
            </label>
            <input
              id="bk-comm"
              type="range"
              min={10}
              max={50}
              step={1}
              value={parsedCommission}
              onChange={(e) => setCommissionPercent(e.target.value)}
              className="w-full accent-[#0A7C66]"
            />
            <p className="mt-1 text-[11px] text-[#647F79]">
              Allowed range: 10% to 50% (default 30%).
            </p>
          </div>

          {/* Transparent money breakdown */}
          {parsedPriceMinor > 0 ? (
            <div className="rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] p-3.5 text-xs text-[#3B5B55] tabular-nums">
              <p className="font-semibold text-[#0B2F29]">What you keep per sale:</p>
              <p className="mt-1">
                Direct sale: You keep{' '}
                <strong className="text-[#0A7C66]">
                  {formatMoney(directSplit.creatorShareMinor, profile.currency)}
                </strong>{' '}
                (Seliber fee {formatMoney(directSplit.platformFeeMinor, profile.currency)}).
              </p>
              <p className="mt-0.5">
                With {parsedCommission}% affiliate: You keep{' '}
                <strong className="text-[#0A7C66]">
                  {formatMoney(affiliateSplit.creatorShareMinor, profile.currency)}
                </strong>{' '}
                · Affiliate {formatMoney(affiliateSplit.affiliateShareMinor, profile.currency)} · Fee{' '}
                {formatMoney(affiliateSplit.platformFeeMinor, profile.currency)}.
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex min-h-[78px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-[#B7CCC6] bg-[#F7FAF9] px-4 py-3 text-center hover:border-[#0A7C66]">
              <UploadCloud className="h-5 w-5 text-[#0A7C66]" />
              <span className="mt-1 text-xs font-semibold text-[#0B2F29]">
                {ebookFile ? ebookFile.name : editingBook ? 'Replace PDF / EPUB (optional)' : 'Upload PDF or EPUB (max 50 MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,.epub,application/pdf,application/epub+zip"
                className="sr-only"
                onChange={(e) => setEbookFile(e.target.files?.[0] || null)}
              />
            </label>

            <label className="flex min-h-[78px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-[#B7CCC6] bg-[#F7FAF9] px-4 py-3 text-center hover:border-[#0A7C66]">
              <UploadCloud className="h-5 w-5 text-[#0A7C66]" />
              <span className="mt-1 text-xs font-semibold text-[#0B2F29]">
                {coverFile ? coverFile.name : editingBook ? 'Replace cover JPG / PNG (optional)' : 'Upload cover JPG / PNG (max 2 MB)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[48px] w-full rounded-[12px] bg-[#0A7C66] text-sm font-semibold text-white hover:bg-[#0E9F83] disabled:opacity-60"
          >
            {busy ? 'Uploading & saving…' : editingBook ? 'Save changes' : 'Submit ebook for approval'}
          </button>
        </form>
      ) : null}

      {/* Creator books list */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0B2F29]">Your ebooks</h2>
        {loading ? (
          <div className="h-28 animate-pulse rounded-[14px] border border-[#DDE7E4] bg-white" />
        ) : books.length === 0 ? (
          <div className="rounded-[14px] border border-[#DDE7E4] bg-white px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#0B2F29]">No ebooks uploaded yet</p>
            <p className="mt-1 text-xs text-[#4C6B64]">
              Tap &ldquo;Add new ebook&rdquo; to publish your first PDF or EPUB guide.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {books.map((book) => (
              <div
                key={book.id}
                className="flex flex-col gap-3 rounded-[14px] border border-[#DDE7E4] bg-white p-3.5 sm:flex-row sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book.id)}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                >
                  <div className="w-[58px] shrink-0">
                    <BookCover coverPath={book.coverPath} title={book.title} author={book.author} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-[#0B2F29]">
                      {book.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#4C6B64] tabular-nums">
                      {formatMoney(book.basePriceMinor, book.baseCurrency)} · {book.commissionPercent}% affiliate ·{' '}
                      <span className="font-semibold text-[#0B2F29]">
                        {book.status === 'pending'
                          ? 'Pending review'
                          : book.status === 'approved'
                            ? 'Live in store'
                            : book.status === 'unpublished'
                              ? 'Unpublished'
                              : 'Removed'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#647F79] tabular-nums">
                      {book.salesCount} buyers · {book.format}
                    </p>
                  </div>
                </button>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(book.id)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] border border-[#DDE7E4] px-3 text-xs font-semibold text-[#0B2F29] hover:bg-[#F7FAF9]"
                  >
                    {copiedId === book.id ? (
                      <Check className="h-3.5 w-3.5 text-[#0A7C66]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#0A7C66]" />
                    )}
                    <span>{copiedId === book.id ? 'Copied' : 'Copy link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(book)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] border border-[#DDE7E4] px-3 text-xs font-semibold text-[#0B2F29] hover:bg-[#F7FAF9]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  {book.status !== 'removed' ? (
                    <button
                      type="button"
                      onClick={() => handleToggleUnpublish(book)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] border border-[#DDE7E4] px-3 text-xs font-semibold text-[#4C6B64] hover:bg-[#F7FAF9]"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>{book.status === 'unpublished' ? 'Submit again' : 'Unpublish'}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sales table */}
      {sales.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#0B2F29]">Recent sales</h2>
          <div className="divide-y divide-[#DDE7E4] rounded-[14px] border border-[#DDE7E4] bg-white">
            {sales.map((order) => (
              <div key={order.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#0B2F29]">{order.bookTitle}</p>
                  <p className="text-[#647F79]">
                    Buyer paid {formatMoney(order.paidAmountMinor, order.paidCurrency)}
                  </p>
                </div>
                <p className="shrink-0 font-bold text-[#0A7C66] tabular-nums">
                  {formatMoney(order.creatorShareBaseMinor, order.baseCurrency)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};
