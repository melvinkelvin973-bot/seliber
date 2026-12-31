import React, { useState } from 'react';
import { LogOut, User } from 'lucide-react';
import { CITIES_BY_COUNTRY } from '../lib/constants';
import { updateUserCityAndName } from '../lib/api';
import type { UserProfile } from '../lib/types';

interface AccountPageProps {
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  profile,
  onOpenAuth,
  onSignOut,
  onProfileUpdated,
}) => {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [city, setCity] = useState(profile?.city || '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[14px] border border-[#DDE7E4] bg-white text-[#0A7C66]">
          <User className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-[#0B2F29]">Your account</h1>
        <p className="mt-2 text-sm text-[#4C6B64]">
          Sign in to manage your city, currency, purchased books, and creator profile.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 min-h-[46px] rounded-[12px] bg-[#0A7C66] px-6 text-sm font-semibold text-white hover:bg-[#0E9F83]"
        >
          Sign in or join
        </button>
      </div>
    );
  }

  const cities = CITIES_BY_COUNTRY[profile.country];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaved(false);
    setBusy(true);
    try {
      await updateUserCityAndName(profile.uid, displayName || profile.displayName, city || profile.city);
      onProfileUpdated({
        ...profile,
        displayName: displayName || profile.displayName,
        city: city || profile.city,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pb-12 pt-5">
      <h1 className="text-2xl font-bold text-[#0B2F29]">Account</h1>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-[14px] border border-[#DDE7E4] bg-white p-5"
      >
        <div>
          <label htmlFor="acc-name" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
            Display name
          </label>
          <input
            id="acc-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">Email</span>
          <p className="min-h-[46px] flex items-center rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#4C6B64]">
            {profile.email}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
              Country &amp; currency
            </span>
            <p className="min-h-[46px] flex items-center rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#4C6B64]">
              {profile.country === 'GH' ? 'Ghana (GHS)' : 'Nigeria (NGN)'}
            </p>
            <p className="mt-1 text-[11px] text-[#647F79]">
              Only an admin can change your country.
            </p>
          </div>

          <div>
            <label htmlFor="acc-city" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
              City or region
            </label>
            <select
              id="acc-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
            >
              {cities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="border-t border-[#DDE7E4] pt-4 text-xs text-[#4C6B64]">
          Plan: <span className="font-semibold text-[#0B2F29]">Free</span> · Personal share code:{' '}
          <span className="font-semibold text-[#0B2F29] tabular-nums">{profile.affiliateCode}</span>
        </div>

        {saved ? (
          <p className="rounded-[10px] border border-[#CBE4DD] bg-[#F1F8F6] px-3 py-2 text-xs text-[#0B2F29]">
            Your profile has been saved.
          </p>
        ) : null}

        {error ? (
          <p className="rounded-[10px] border border-[#F2C6C6] bg-[#FDF2F2] px-3 py-2 text-xs text-[#8C2F2F]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] w-full rounded-[12px] bg-[#0A7C66] px-5 text-sm font-semibold text-white hover:bg-[#0E9F83] disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </form>

      <button
        type="button"
        onClick={onSignOut}
        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] border border-[#DDE7E4] bg-white text-sm font-semibold text-[#8C2F2F] hover:bg-[#FDF2F2]"
      >
        <LogOut className="h-4 w-4" />
        <span>Sign out</span>
      </button>
    </div>
  );
};
