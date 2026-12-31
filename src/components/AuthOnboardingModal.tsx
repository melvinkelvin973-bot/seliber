import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  CITIES_BY_COUNTRY,
  COUNTRIES,
  currencyForCountry,
  generateAffiliateCode,
} from '../lib/constants';
import { createUserProfile } from '../lib/api';
import { SeliberLogo } from './SeliberLogo';
import type { Country, UserProfile } from '../lib/types';

interface AuthOnboardingModalProps {
  open: boolean;
  firebaseUser: FirebaseUser | null;
  needsOnboarding: boolean;
  onClose: () => void;
  onProfileCreated: (profile: UserProfile) => void;
}

function friendlyAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
  if (code.includes('invalid-credential') || code.includes('wrong-password')) {
    return 'Email or password is not correct. Please check and try again.';
  }
  if (code.includes('email-already-in-use')) {
    return 'An account already uses this email. Try signing in instead.';
  }
  if (code.includes('weak-password')) {
    return 'Please choose a password with at least 6 characters.';
  }
  if (code.includes('popup-closed-by-user')) {
    return 'Sign-in window was closed before finishing.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not turned on yet in your Firebase Console. Check DEPLOY.md step 2, or continue with Google.';
  }
  return 'Could not finish sign-in. Please try again.';
}

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  open,
  firebaseUser,
  needsOnboarding,
  onClose,
  onProfileCreated,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState<Country>('GH');
  const [city, setCity] = useState<string>(CITIES_BY_COUNTRY.GH[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open && !needsOnboarding) return null;

  const handleCountryChange = (next: Country) => {
    setCountry(next);
    setCity(CITIES_BY_COUNTRY[next][0]);
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // App auth listener will check if user needs country/city onboarding.
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = displayName.trim() || email.split('@')[0];
        await updateProfile(cred.user, { displayName: cleanName });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFinishOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError('');
    setBusy(true);
    try {
      const name =
        displayName.trim() || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Reader';
      const currency = currencyForCountry(country);
      const profile = await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: name,
        photoURL: firebaseUser.photoURL || undefined,
        country,
        city,
        currency,
        affiliateCode: generateAffiliateCode(name),
        plan: 'free',
      });
      onProfileCreated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your country and city.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2F29]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-t-[20px] border border-[#DDE7E4] bg-white p-6 shadow-xl sm:rounded-[18px]"
      >
        <div className="flex items-center justify-between">
          <SeliberLogo variant="light" size="sm" />
          {!needsOnboarding ? (
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[#4C6B64] hover:bg-[#F7FAF9]"
              aria-label="Close sign in dialog"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        {needsOnboarding && firebaseUser ? (
          <form onSubmit={handleFinishOnboarding} className="mt-5 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-[#0B2F29]">Where are you based?</h2>
              <p className="mt-1 text-sm text-[#4C6B64]">
                Your country sets your store currency and Paystack checkout. You cannot change your
                country later — only an admin can update it.
              </p>
            </div>

            <div>
              <label htmlFor="onboard-name" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                Your name
              </label>
              <input
                id="onboard-name"
                type="text"
                required
                value={displayName || firebaseUser.displayName || ''}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your name"
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">Country</span>
              <div className="grid grid-cols-2 gap-2.5">
                {COUNTRIES.map((item) => {
                  const selected = country === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => handleCountryChange(item.code)}
                      className={`min-h-[52px] rounded-[12px] border px-3 text-left transition-colors ${
                        selected
                          ? 'border-[#0A7C66] bg-[#0A7C66]/8 text-[#0B2F29]'
                          : 'border-[#DDE7E4] bg-white text-[#3B5B55] hover:bg-[#F7FAF9]'
                      }`}
                    >
                      <span className="block text-sm font-semibold">{item.name}</span>
                      <span className="block text-xs text-[#4C6B64]">
                        {item.currency} ({item.symbol})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="onboard-city" className="mb-1.5 block text-xs font-semibold text-[#0B2F29]">
                City or region
              </label>
              <select
                id="onboard-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              >
                {CITIES_BY_COUNTRY[country].map((cityName) => (
                  <option key={cityName} value={cityName}>
                    {cityName}
                  </option>
                ))}
              </select>
            </div>

            {error ? (
              <p className="rounded-[10px] border border-[#F2C6C6] bg-[#FDF2F2] px-3 py-2 text-xs text-[#8C2F2F]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="min-h-[48px] w-full rounded-[12px] bg-[#0A7C66] text-sm font-semibold text-white transition-colors hover:bg-[#0E9F83] disabled:opacity-60"
            >
              {busy ? 'Saving your profile…' : 'Continue to Seliber'}
            </button>
          </form>
        ) : (
          <div className="mt-4">
            <h2 className="text-xl font-bold text-[#0B2F29]">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-[#4C6B64]">
              Buy ebooks, sell your own PDF or EPUB guides, and track downloads in one place.
            </p>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-[#DDE7E4] bg-white px-4 text-sm font-semibold text-[#0B2F29] transition-colors hover:bg-[#F7FAF9] disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="my-4 flex items-center gap-3 text-xs text-[#647F79]">
              <span className="h-px flex-1 bg-[#DDE7E4]" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-[#DDE7E4]" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'signup' ? (
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Full name"
                  className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
                />
              ) : null}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 characters)"
                className="min-h-[46px] w-full rounded-[12px] border border-[#DDE7E4] bg-[#F7FAF9] px-3.5 text-sm text-[#0B2F29] focus:border-[#0A7C66] focus:bg-white focus:outline-none"
              />

              {error ? (
                <p className="rounded-[10px] border border-[#F2C6C6] bg-[#FDF2F2] px-3 py-2 text-xs text-[#8C2F2F]">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="min-h-[48px] w-full rounded-[12px] bg-[#0A7C66] text-sm font-semibold text-white transition-colors hover:bg-[#0E9F83] disabled:opacity-60"
              >
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-[#4C6B64]">
              {mode === 'signin' ? 'New to Seliber? ' : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setError('');
                }}
                className="font-semibold text-[#0A7C66] hover:underline"
              >
                {mode === 'signin' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
