import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { NavTab } from '../types/store';

interface HeaderProps {
  activeTab: NavTab;
  cartCount: number;
  onSelectTab: (tab: NavTab) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'store', label: '3D Store' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'billing', label: 'Billing' },
  { id: 'qr', label: 'QR Offers' },
  { id: 'owner', label: 'Owner' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  cartCount,
  onSelectTab,
  onOpenCart,
}) => {
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-black/8 bg-white">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('store')}
          className="text-xl font-bold tracking-tight text-[#141918] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155E4B]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          SmartMart
        </button>

        {/* Zone 2: 5 clean single-line text navigation links */}
        <nav className="flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155E4B] ${
                  active
                    ? 'text-[#141918]'
                    : 'text-[#5A6360] hover:text-[#141918]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute right-0 -bottom-[19px] left-0 h-[2px] bg-[#155E4B]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 rounded-lg bg-[#155E4B] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#114B3C] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#155E4B]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Cart</span>
            <span className="font-mono text-xs tabular-nums opacity-90">({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
};
