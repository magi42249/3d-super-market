import React, { useEffect, useMemo, useState } from 'react';
import { Clock, MapPin, Plus, Search, Star } from 'lucide-react';
import {
  DEPARTMENTS,
  formatPrice,
  PRODUCTS,
  STORE_HERO_IMAGE,
} from '../data/catalog';
import {
  formatCountdown,
  getDiscountedPriceINR,
  getOfferClosingLabel,
  getTodayOffers,
} from '../data/offers';
import { Currency, DepartmentId, Product, StoreOffer } from '../types/store';
import { ProductMedia } from './ProductGraphic';

interface CatalogViewProps {
  offers: StoreOffer[];
  currency: Currency;
  onChangeCurrency: (currency: Currency) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (productId: string, variantId: string) => void;
  onLocateInStore: (productId: string) => void;
  onEnter3DStore: () => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'rating';

export const CatalogView: React.FC<CatalogViewProps> = ({
  offers,
  currency,
  onChangeCurrency,
  onSelectProduct,
  onQuickAdd,
  onLocateInStore,
  onEnter3DStore,
}) => {
  const [selectedDept, setSelectedDept] = useState<'all' | DepartmentId>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
      if (selectedDept !== 'all' && p.department !== selectedDept) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.variants[0].priceINR - b.variants[0].priceINR);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.variants[0].priceINR - a.variants[0].priceINR);
    }
    if (sortBy === 'rating') {
      return [...list].sort((a, b) => b.rating - a.rating);
    }
    return list;
  }, [selectedDept, query, sortBy]);

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Editorial Storefront Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-[#141918]">
        <img
          src={STORE_HERO_IMAGE}
          alt="SmartMart flagship supermarket aisles"
          className="h-[300px] w-full object-cover opacity-80"
        />
        <div
          className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/35 to-transparent p-8 md:p-10"
        >
          <p className="text-xs font-medium text-white/80">
            5 Aisles · 24 Everyday Essentials · Same-Day Delivery & Store Pickup
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h1 className="max-w-xl text-3xl font-bold tracking-tight text-white md:text-4xl">
              Fresh groceries, ready to browse on the shelf or in list view.
            </h1>
            <button
              type="button"
              onClick={onEnter3DStore}
              className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#141918] transition-colors hover:bg-[#F0F2EF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Walk Inside 3D Store
            </button>
          </div>
        </div>
      </section>

      {/* Live Offers Countdown Strip */}
      <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {getTodayOffers(offers, nowMs).slice(0, 5).map((offer) => (
          <button
            key={offer.id}
            type="button"
            onClick={() => setSelectedDept(offer.department)}
            className="flex flex-col justify-between rounded-xl border border-black/10 bg-white p-3.5 text-left transition-colors hover:border-[#155E4B] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#5A6360]">
                Aisle {offer.aisleNumber}
              </span>
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                style={{ backgroundColor: offer.accentHex }}
              >
                {offer.badgeText}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-bold text-[#141918] leading-snug">{offer.title}</p>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5A6360]">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-[#155E4B]" />
                {getOfferClosingLabel(offer.endsAt, nowMs)}
              </span>
              <span className="font-mono font-bold text-[#141918] tabular-nums">
                {formatCountdown(offer.endsAt, nowMs)}
              </span>
            </div>
          </button>
        ))}
      </section>

      {/* Filter & Search Toolbar */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-black/8 pb-5">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EAECE9] p-1">
          <button
            type="button"
            onClick={() => setSelectedDept('all')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedDept === 'all'
                ? 'bg-white text-[#141918] shadow-sm'
                : 'text-[#5A6360] hover:text-[#141918]'
            }`}
          >
            All Aisles ({PRODUCTS.length})
          </button>
          {DEPARTMENTS.map((dept) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => setSelectedDept(dept.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDept === dept.id
                  ? 'bg-white text-[#141918] shadow-sm'
                  : 'text-[#5A6360] hover:text-[#141918]'
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A6360]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products or brands"
              className="h-9 w-60 rounded-lg border border-black/12 bg-white pr-3 pl-9 text-sm outline-none focus:border-[#155E4B]"
            />
          </div>

          {/* Sort Select */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-9 rounded-lg border border-black/12 bg-white px-3 text-xs font-medium text-[#141918] outline-none focus:border-[#155E4B]"
            aria-label="Sort products"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>

          {/* Currency Switcher */}
          <div className="flex items-center gap-0.5 rounded-lg border border-black/12 bg-white p-0.5">
            {(['INR', 'USD'] as const).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => onChangeCurrency(curr)}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  currency === curr
                    ? 'bg-[#155E4B] text-white'
                    : 'text-[#5A6360] hover:text-[#141918]'
                }`}
              >
                {curr === 'INR' ? '₹ INR' : '$ USD'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center">
          <h2 className="text-lg font-semibold text-[#141918]">No products match your search</h2>
          <p className="mt-1 text-sm text-[#5A6360]">
            Try clearing your search text or selecting All Aisles.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedDept('all');
            }}
            className="mt-4 rounded-lg border border-black/15 bg-white px-4 py-2 text-sm font-medium text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const v0 = product.variants[0];
            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-black/8 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="relative block aspect-[4/3] w-full overflow-hidden text-left cursor-pointer"
                >
                  <ProductMedia product={product} className="h-full w-full" />
                </button>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#5A6360]">
                      <span>
                        {product.brand} · Aisle {product.aisleNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#141918] tabular-nums">
                        <Star className="h-3 w-3 fill-[#C59D5F] text-[#C59D5F]" />
                        {product.rating.toFixed(1)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="mt-1.5 block text-left text-[15px] font-semibold leading-snug text-[#141918] hover:text-[#155E4B] cursor-pointer"
                    >
                      {product.name}
                    </button>

                    <p className="mt-1 text-xs text-[#5A6360] line-clamp-2">
                      {product.shortDesc}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-black/6 pt-3">
                    {(() => {
                      const pricing = getDiscountedPriceINR(product.id, v0.priceINR, nowMs);
                      return (
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <p className="font-mono text-sm font-bold text-[#155E4B] tabular-nums">
                              {formatPrice(pricing.finalPriceINR, currency)}
                            </p>
                            {pricing.offer && (
                              <span className="font-mono text-[11px] text-[#7A837F] line-through tabular-nums">
                                {formatPrice(pricing.originalPriceINR, currency)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#5A6360]">
                            {v0.label}
                            {pricing.offer ? ` · ${pricing.offer.badgeText}` : ''}
                          </p>
                        </div>
                      );
                    })()}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onLocateInStore(product.id)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/12 text-[#3F4845] transition-colors hover:border-[#155E4B] hover:text-[#155E4B] cursor-pointer"
                        title="Locate in 3D Store"
                        aria-label={`Locate ${product.name} in 3D Store`}
                      >
                        <MapPin className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAdd(product.id, v0.id)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#155E4B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#114B3C] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};
