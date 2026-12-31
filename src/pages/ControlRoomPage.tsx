import React, { useEffect, useState } from 'react';
import { Check, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { NotFoundPage } from './NotFoundPage';
import {
  activateServerAdminClaim,
  adminDeleteBook,
  adminSetBookStatus,
  createBookRecord,
  fetchAllBooksForAdmin,
  saveCountrySetting,
  saveExchangeRateSetting,
  seedStarterOfficialBooks,
} from '../lib/api';
import {
  CATEGORIES,
  formatMoney,
  OFFICIAL_STORE_NAME,
} from '../lib/constants';
import { uploadCoverFile, uploadEbookFile } from '../lib/storage';
import type {
  BookCategory,
  BookRecord,
  Country,
  CountrySetting,
  ExchangeRateSetting,
  UserProfile,
} from '../lib/types';

interface ControlRoomPageProps {
  isAdmin: boolean;
  profile: UserProfile | null;
  countrySettings: Record<Country, CountrySetting>;
  exchangeRate: ExchangeRateSetting;
  onGoHome: () => void;
  onSettingsUpdated: () => void;
  onBooksChanged: () => void;
}

const BOOK_CATEGORIES = CATEGORIES.filter((c): c is BookCategory => c !== 'All');

export const ControlRoomPage: React.FC<ControlRoomPageProps> = ({
  isAdmin,
  profile,
  countrySettings,
  exchangeRate,
  onGoHome,
  onSettingsUpdated,
  onBooksChanged,
}) => {
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [claimStatus, setClaimStatus] = useState('');

  // Settings form state
  const [ghSetting, setGhSetting] = useState<CountrySetting>(countrySettings.GH);
  const [ngSetting, setNgSetting] = useState<CountrySetting>(countrySettings.NG);
  const [rateForm, setRateForm] = useState<ExchangeRateSetting>(exchangeRate);

  // Official upload form state
  const [showOfficialForm, setShowOfficialForm] = useState(false);
  const [offTitle, setOffTitle] = useState('');
  const [offAuthor, setOffAuthor] = useState(OFFICIAL_STORE_NAME);
  const [offDesc, setOffDesc] = useState('');
  const [offCategory, setOffCategory] = useState<BookCategory>('Business');
  const [offCountry, setOffCountry] = useState<Country>('GH');
  const [offPages, setOffPages] = useState('100');
  const [offPriceMajor, setOffPriceMajor] = useState('50');
  const [offComm, setOffComm] = useState('30');
  const [offBookFile, setOffBookFile] = useState<File | null>(null);
  const [offCoverFile, setOffCoverFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const loadBooks = async () => {
    setLoading(true);
    try {
      const list = await fetchAllBooksForAdmin();
      setBooks(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load books.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadBooks();
    }
  }, [isAdmin]);

  useEffect(() => {
    setGhSetting(countrySettings.GH);
    setNgSetting(countrySettings.NG);
    setRateForm(exchangeRate);
  }, [countrySettings, exchangeRate]);

  // Anyone who is NOT verified admin sees the exact normal "Page not found" screen.
  if (!isAdmin) {
    return <NotFoundPage onGoHome={onGoHome} />;
  }

  const handleStatus = async (bookId: string, status: 'approved' | 'removed' | 'unpublished') => {
    setError('');
    setNotice('');
    try {
      await adminSetBookStatus(bookId, status);
      setNotice(`Book marked as ${status}.`);
      await loadBooks();
      onBooksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update book status.');
    }
  };

  const handleDelete = async (bookId: string) => {
    setError('');
    setNotice('');
    try {
      await adminDeleteBook(bookId);
      setNotice('Book removed permanently.');
      await loadBooks();
      onBooksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete book.');
    }
  };

  const handleSeedStarter = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const count = await seedStarterOfficialBooks();
      setNotice(`Saved ${count} Seliber Official books and default GH/NG settings to Firestore.`);
      await loadBooks();
      onSettingsUpdated();
      onBooksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seed starter catalog.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivateClaim = async () => {
    setClaimStatus('Contacting server…');
    try {
      const res = await activateServerAdminClaim();
      if (res.granted) {
        setClaimStatus('Server admin claim granted! Sign out and sign back in once to refresh your token.');
      }
    } catch {
      setClaimStatus(
        'Deploy Cloud Functions with DEPLOY.md first so syncAdminClaim is live on your Firebase project.'
      );
    }
  };

  const handleSaveCountry = async (setting: CountrySetting) => {
    setError('');
    setNotice('');
    try {
      await saveCountrySetting(setting);
      setNotice(`${setting.country === 'GH' ? 'Ghana' : 'Nigeria'} fee settings saved.`);
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save country settings.');
    }
  };

  const handleSaveRate = async () => {
    setError('');
    setNotice('');
    try {
      await saveExchangeRateSetting(rateForm);
      setNotice('Exchange rate settings saved.');
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save exchange rate.');
    }
  };

  const handleOfficialUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !offBookFile || !offCoverFile) {
      setError('Choose both an ebook file and a cover image.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const uploadedBook = await uploadEbookFile(offBookFile, 'official/books');
      const uploadedCover = await uploadCoverFile(offCoverFile, 'official/covers');
      const currency = offCountry === 'GH' ? 'GHS' : 'NGN';
      await createBookRecord(`official-${Date.now()}`, {
        creatorId: profile.uid,
        creatorName: OFFICIAL_STORE_NAME,
        creatorCountry: offCountry,
        isOfficial: true,
        title: offTitle,
        author: offAuthor,
        description: offDesc,
        category: offCategory,
        format: uploadedBook.format,
        pages: Number(offPages) || 1,
        filePath: uploadedBook.path,
        fileSizeBytes: uploadedBook.sizeBytes,
        coverPath: uploadedCover.path,
        baseCurrency: currency,
        basePriceMinor: Math.max(0, Math.round((Number(offPriceMajor) || 0) * 100)),
        commissionPercent: Math.max(10, Math.min(50, Number(offComm) || 30)),
        status: 'approved',
        featured: true,
      });
      setNotice('Published as Seliber Official.');
      setShowOfficialForm(false);
      setOffTitle('');
      setOffDesc('');
      setOffBookFile(null);
      setOffCoverFile(null);
      await loadBooks();
      onBooksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish official book.');
    } finally {
      setBusy(false);
    }
  };

  const pendingBooks = books.filter((b) => b.status === 'pending');

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-12 pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#0B2F29]">
            <ShieldCheck className="h-6 w-6 text-[#0A7C66]" />
            <span>Control Room</span>
          </h1>
          <p className="mt-1 text-sm text-[#4C6B64]">
            Hidden admin console for approving books, managing Seliber Official uploads, and editing money settings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSeedStarter}
            className="min-h-[44px] rounded-[12px] border border-[#DDE7E4] bg-white px-4 text-xs font-semibold text-[#0B2F29] hover:bg-[#F7FAF9]"
          >
            Seed starter catalog
          </button>
          <button
            type="button"
            onClick={() => setShowOfficialForm((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-[#0A7C66] px-4 text-xs font-semibold text-white hover:bg-[#0E9F83]"
          >
            <Plus className="h-4 w-4" />
            <span>Upload Official Book</span>
          </button>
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

      {/* Admin custom claim sync */}
      <div className="flex flex-col gap-3 rounded-[14px] border border-[#DDE7E4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-[#4C6B64]">
          <p className="font-semibold text-[#0B2F29]">Server admin custom claim</p>
          <p className="mt-0.5">
            {claimStatus ||
              'Run once after deploying Cloud Functions to attach admin: true to your Firebase token.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleActivateClaim}
          className="min-h-[42px] shrink-0 rounded-[10px] border border-[#DDE7E4] px-4 text-xs font-semibold text-[#0B2F29] hover:bg-[#F7FAF9]"
        >
          Activate server admin claim
        </button>
      </div>

      {/* Upload as Seliber Official */}
      {showOfficialForm ? (
        <form
          onSubmit={handleOfficialUpload}
          className="space-y-4 rounded-[14px] border border-[#DDE7E4] bg-white p-5"
        >
          <h2 className="text-base font-bold text-[#0B2F29]">Publish as {OFFICIAL_STORE_NAME}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Book title"
              value={offTitle}
              onChange={(e) => setOffTitle(e.target.value)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm"
            />
            <input
              required
              placeholder="Author"
              value={offAuthor}
              onChange={(e) => setOffAuthor(e.target.value)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm"
            />
            <select
              value={offCategory}
              onChange={(e) => setOffCategory(e.target.value as BookCategory)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm"
            >
              {BOOK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={offCountry}
              onChange={(e) => setOffCountry(e.target.value as Country)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm"
            >
              <option value="GH">Base currency: Ghana (GHS)</option>
              <option value="NG">Base currency: Nigeria (NGN)</option>
            </select>
            <input
              type="number"
              min={0}
              required
              placeholder="Price (0 for free)"
              value={offPriceMajor}
              onChange={(e) => setOffPriceMajor(e.target.value)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
            />
            <input
              type="number"
              min={1}
              required
              placeholder="Pages"
              value={offPages}
              onChange={(e) => setOffPages(e.target.value)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
            />
            <input
              type="number"
              min={10}
              max={50}
              required
              placeholder="Affiliate %"
              value={offComm}
              onChange={(e) => setOffComm(e.target.value)}
              className="min-h-[44px] rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
            />
          </div>
          <textarea
            required
            rows={3}
            minLength={10}
            placeholder="Book description"
            value={offDesc}
            onChange={(e) => setOffDesc(e.target.value)}
            className="w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] p-3 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <label className="rounded-[10px] border border-dashed border-[#B7CCC6] p-3 cursor-pointer">
              Ebook file (PDF/EPUB): <strong>{offBookFile?.name || 'Choose file'}</strong>
              <input
                type="file"
                accept=".pdf,.epub"
                className="sr-only"
                onChange={(e) => setOffBookFile(e.target.files?.[0] || null)}
              />
            </label>
            <label className="rounded-[10px] border border-dashed border-[#B7CCC6] p-3 cursor-pointer">
              Cover image (JPG/PNG): <strong>{offCoverFile?.name || 'Choose file'}</strong>
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => setOffCoverFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] rounded-[12px] bg-[#0A7C66] px-6 text-sm font-semibold text-white hover:bg-[#0E9F83] disabled:opacity-60"
          >
            {busy ? 'Publishing…' : 'Publish live immediately'}
          </button>
        </form>
      ) : null}

      {/* Exchange Rate & Country Fee Settings */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="space-y-3 rounded-[14px] border border-[#DDE7E4] bg-white p-4">
          <h2 className="text-sm font-bold text-[#0B2F29]">Exchange rate (GHS → NGN)</h2>
          <label className="block text-xs text-[#4C6B64]">
            Base rate (NGN per 1 GHS)
            <input
              type="number"
              step="0.01"
              value={rateForm.baseRateNgnPerGhs}
              onChange={(e) =>
                setRateForm({ ...rateForm, baseRateNgnPerGhs: Number(e.target.value) })
              }
              className="mt-1 min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
            />
          </label>
          <label className="block text-xs text-[#4C6B64]">
            Safety margin (%)
            <input
              type="number"
              step="0.5"
              min="0"
              max="25"
              value={rateForm.safetyMarginPercent}
              onChange={(e) =>
                setRateForm({ ...rateForm, safetyMarginPercent: Number(e.target.value) })
              }
              className="mt-1 min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-[#0B2F29]">
            <input
              type="checkbox"
              checked={rateForm.manualOverrideEnabled}
              onChange={(e) =>
                setRateForm({ ...rateForm, manualOverrideEnabled: e.target.checked })
              }
            />
            <span>Use manual override rate</span>
          </label>
          {rateForm.manualOverrideEnabled ? (
            <input
              type="number"
              step="0.01"
              placeholder="Manual NGN per 1 GHS"
              value={rateForm.manualRateNgnPerGhs || ''}
              onChange={(e) =>
                setRateForm({ ...rateForm, manualRateNgnPerGhs: Number(e.target.value) })
              }
              className="min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
            />
          ) : null}
          <button
            type="button"
            onClick={handleSaveRate}
            className="min-h-[42px] w-full rounded-[10px] bg-[#0A7C66] text-xs font-semibold text-white hover:bg-[#0E9F83]"
          >
            Save rate
          </button>
        </div>

        {[
          { label: 'Ghana settings (GHS)', data: ghSetting, setData: setGhSetting },
          { label: 'Nigeria settings (NGN)', data: ngSetting, setData: setNgSetting },
        ].map(({ label, data, setData }) => (
          <div key={data.country} className="space-y-3 rounded-[14px] border border-[#DDE7E4] bg-white p-4">
            <h2 className="text-sm font-bold text-[#0B2F29]">{label}</h2>
            <label className="block text-xs text-[#4C6B64]">
              Platform fee (%)
              <input
                type="number"
                step="0.5"
                value={data.platformFeePercent}
                onChange={(e) =>
                  setData({ ...data, platformFeePercent: Number(e.target.value) })
                }
                className="mt-1 min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs text-[#4C6B64]">
              Flat fee ({data.currency})
              <input
                type="number"
                value={data.platformFeeFlatMinor / 100}
                onChange={(e) =>
                  setData({ ...data, platformFeeFlatMinor: Math.round(Number(e.target.value) * 100) })
                }
                className="mt-1 min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs text-[#4C6B64]">
              Min paid price ({data.currency})
              <input
                type="number"
                value={data.minPaidPriceMinor / 100}
                onChange={(e) =>
                  setData({ ...data, minPaidPriceMinor: Math.round(Number(e.target.value) * 100) })
                }
                className="mt-1 min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs text-[#4C6B64]">
              Min withdrawal ({data.currency})
              <input
                type="number"
                value={data.minWithdrawalMinor / 100}
                onChange={(e) =>
                  setData({ ...data, minWithdrawalMinor: Math.round(Number(e.target.value) * 100) })
                }
                className="mt-1 min-h-[40px] w-full rounded-[10px] border border-[#DDE7E4] bg-[#F7FAF9] px-3 text-sm tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={() => handleSaveCountry(data)}
              className="min-h-[42px] w-full rounded-[10px] bg-[#0A7C66] text-xs font-semibold text-white hover:bg-[#0E9F83]"
            >
              Save {data.country} settings
            </button>
          </div>
        ))}
      </div>

      {/* Book moderation queue */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0B2F29]">
          Books ({books.length} total · {pendingBooks.length} pending approval)
        </h2>

        {loading ? (
          <div className="h-24 animate-pulse rounded-[14px] border border-[#DDE7E4] bg-white" />
        ) : books.length === 0 ? (
          <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-6 text-center text-sm text-[#4C6B64]">
            No books stored in Firestore yet. Click &ldquo;Seed starter catalog&rdquo; above or upload an official book.
          </div>
        ) : (
          <div className="divide-y divide-[#DDE7E4] rounded-[14px] border border-[#DDE7E4] bg-white">
            {books.map((book) => (
              <div
                key={book.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0B2F29]">{book.title}</p>
                  <p className="text-xs text-[#4C6B64] tabular-nums">
                    {book.creatorName} ({book.creatorCountry}) ·{' '}
                    {formatMoney(book.basePriceMinor, book.baseCurrency)} · Status:{' '}
                    <strong className="text-[#0B2F29]">{book.status}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {book.status !== 'approved' ? (
                    <button
                      type="button"
                      onClick={() => handleStatus(book.id, 'approved')}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] bg-[#0A7C66] px-3 text-xs font-semibold text-white hover:bg-[#0E9F83]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  ) : null}
                  {book.status !== 'removed' ? (
                    <button
                      type="button"
                      onClick={() => handleStatus(book.id, 'removed')}
                      className="min-h-[38px] rounded-[10px] border border-[#DDE7E4] px-3 text-xs font-semibold text-[#8C2F2F] hover:bg-[#FDF2F2]"
                    >
                      Remove
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleDelete(book.id)}
                    aria-label={`Delete ${book.title}`}
                    className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[10px] border border-[#DDE7E4] text-[#647F79] hover:bg-[#FDF2F2] hover:text-[#8C2F2F]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
