import React from 'react';
import { BookMarked, Home, PlusSquare, Wallet } from 'lucide-react';

interface BottomNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const ITEMS = [
  { label: 'Home', path: '/', icon: Home },
  { label: 'Library', path: '/library', icon: BookMarked },
  { label: 'Sell', path: '/creator', icon: PlusSquare },
  { label: 'Wallet', path: '/wallet', icon: Wallet },
];

export const BottomNav: React.FC<BottomNavProps> = ({ currentPath, onNavigate }) => {
  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#DDE7E4] bg-white/95 pb-safe backdrop-blur-md md:hidden"
    >
      <div className="grid h-14 grid-cols-4 items-center">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.path === '/'
              ? currentPath === '/' || currentPath.startsWith('/book/')
              : currentPath.startsWith(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0A7C66] ${
                active ? 'text-[#0A7C66]' : 'text-[#5C7771]'
              }`}
            >
              <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.4 : 1.9} />
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
