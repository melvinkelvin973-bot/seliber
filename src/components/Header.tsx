import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  LogIn,
  LogOut,
  Menu,
  Store,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { SeliberLogo } from './SeliberLogo';
import type { UserProfile } from '../lib/types';

interface HeaderProps {
  profile: UserProfile | null;
  authSignedIn: boolean;
  onNavigate: (path: string) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  profile,
  authSignedIn,
  onNavigate,
  onOpenAuth,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const go = (path: string) => {
    setMenuOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#DDE7E4] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4">
        <button
          type="button"
          onClick={() => go('/')}
          className="flex min-h-[44px] items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7C66]"
          aria-label="Seliber home"
        >
          <SeliberLogo variant="light" size="md" />
        </button>

        {/* Desktop navigation links */}
        <nav className="hidden items-center gap-6 text-sm font-medium text-[#3B5B55] md:flex">
          <button
            type="button"
            onClick={() => go('/')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0B2F29]"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go('/library')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0B2F29]"
          >
            My purchases
          </button>
          <button
            type="button"
            onClick={() => go('/creator')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0B2F29]"
          >
            Creator dashboard
          </button>
          <button
            type="button"
            onClick={() => go('/wallet')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0B2F29]"
          >
            Wallet
          </button>
        </nav>

        {/* Account & Menu button */}
        <div className="relative flex items-center shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[10px] border border-[#DDE7E4] bg-white px-2.5 text-sm font-medium text-[#0B2F29] transition-colors hover:bg-[#F7FAF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7C66]"
            aria-label="Open account menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : profile ? (
              <>
                <span className="hidden max-w-[110px] truncate text-xs font-medium md:inline">
                  {profile.displayName}
                </span>
                <User className="h-5 w-5 text-[#0A7C66]" />
              </>
            ) : (
              <Menu className="h-5 w-5 text-[#0B2F29]" />
            )}
          </button>

          {menuOpen ? (
            <div className="absolute right-0 top-[52px] w-64 overflow-hidden rounded-[14px] border border-[#DDE7E4] bg-white shadow-lg shadow-[#0B2F29]/8">
              {profile ? (
                <div className="border-b border-[#DDE7E4] px-4 py-3">
                  <p className="truncate text-sm font-semibold text-[#0B2F29]">
                    {profile.displayName}
                  </p>
                  <p className="truncate text-xs text-[#4C6B64]">
                    {profile.city} · {profile.country === 'GH' ? 'Ghana (GHS)' : 'Nigeria (NGN)'}
                  </p>
                </div>
              ) : null}

              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => go('/creator')}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-[#0B2F29] transition-colors hover:bg-[#F7FAF9]"
                >
                  <Store className="h-4 w-4 text-[#0A7C66]" />
                  <span>Creator dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => go('/library')}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-[#0B2F29] transition-colors hover:bg-[#F7FAF9]"
                >
                  <BookMarked className="h-4 w-4 text-[#0A7C66]" />
                  <span>My purchases</span>
                </button>
                <button
                  type="button"
                  onClick={() => go('/wallet')}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-[#0B2F29] transition-colors hover:bg-[#F7FAF9]"
                >
                  <Wallet className="h-4 w-4 text-[#0A7C66]" />
                  <span>Wallet</span>
                </button>
                <button
                  type="button"
                  onClick={() => go('/account')}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-[#0B2F29] transition-colors hover:bg-[#F7FAF9]"
                >
                  <User className="h-4 w-4 text-[#0A7C66]" />
                  <span>Account</span>
                </button>
              </div>

              <div className="border-t border-[#DDE7E4] p-1.5">
                {authSignedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-[#8C2F2F] transition-colors hover:bg-[#FDF2F2]"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#0A7C66] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#0E9F83]"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Sign in or join</span>
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
};
