import React from 'react';
import { Wallet } from 'lucide-react';
import { formatMoney } from '../lib/constants';
import type { CountrySetting, Currency, UserProfile } from '../lib/types';

interface WalletPreviewPageProps {
  profile: UserProfile | null;
  viewerCurrency: Currency;
  countrySetting: CountrySetting;
  onOpenAuth: () => void;
}

export const WalletPreviewPage: React.FC<WalletPreviewPageProps> = ({
  profile,
  viewerCurrency,
  countrySetting,
  onOpenAuth,
}) => {
  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[14px] border border-[#DDE7E4] bg-white text-[#0A7C66]">
          <Wallet className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-[#0B2F29]">Wallet</h1>
        <p className="mt-2 text-sm text-[#4C6B64]">
          One wallet holds both your creator earnings and affiliate commissions in your own currency.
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

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 pb-12 pt-5">
      <h1 className="text-2xl font-bold text-[#0B2F29]">Wallet</h1>

      {/* Main emerald balance card from UI direction */}
      <div className="rounded-[18px] bg-gradient-to-br from-[#0A7C66] to-[#0E9F83] p-6 text-white">
        <p className="text-xs font-medium text-white/80">Available to withdraw</p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
          {viewerCurrency === 'GHS' ? 'GHS 0' : '₦0'}
        </p>
        <p className="mt-3 text-sm text-white/85 tabular-nums">
          Pending: {viewerCurrency === 'GHS' ? 'GHS 0' : '₦0'}
        </p>

        <button
          type="button"
          disabled
          className="mt-5 min-h-[48px] w-full rounded-[12px] bg-[#F5B731] px-5 text-sm font-bold text-[#0B2F29] opacity-85 sm:w-auto sm:min-w-[180px]"
        >
          Withdraw
        </button>
        <p className="mt-2.5 text-xs text-white/80">
          Minimum withdrawal: {formatMoney(countrySetting.minWithdrawalMinor, viewerCurrency)} ·
          Automated ledger, 1-hour pending hold, and {profile.country === 'GH' ? 'Mobile Money' : 'bank transfer'} withdrawals arrive in Phase 2.
        </p>
      </div>

      {/* Recent earnings and withdrawals list */}
      <div className="rounded-[14px] border border-[#DDE7E4] bg-white p-5">
        <h2 className="text-sm font-bold text-[#0B2F29]">Recent earnings and withdrawals</h2>
        <p className="mt-2 text-sm text-[#4C6B64]">
          No wallet transactions yet. When you sell books or request payouts starting in Phase 2, every credit and debit record will appear here.
        </p>
      </div>
    </div>
  );
};
