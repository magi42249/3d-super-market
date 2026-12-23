import React, { useEffect, useState } from 'react';
import { Check, Clock, MapPin, Minus, Plus, Star, X } from 'lucide-react';
import { formatPrice, getDepartmentById } from '../data/catalog';
import { formatCountdown, getDiscountedPriceINR, getOfferClosingLabel } from '../data/offers';
import { Currency, Product } from '../types/store';
import { ProductMedia } from './ProductGraphic';

interface ProductDetailModalProps {
  product: Product | null;
  currency: Currency;
  onClose: () => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onLocateInStore: (productId: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  currency,
  onClose,
  onAddToCart,
  onLocateInStore,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id ?? '');
      setQty(1);
      setAdded(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [product, onClose]);

  if (!product) return null;

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const dept = getDepartmentById(product.department);
  const pricing = getDiscountedPriceINR(product.id, variant.priceINR, nowMs);

  const handleAdd = () => {
    onAddToCart(product.id, variant.id, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div
        className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl bg-white shadow-2xl md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#141918] shadow-sm transition-colors hover:bg-[#F0F2EF] cursor-pointer"
          aria-label="Close product details"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left: Product Image */}
        <div className="relative bg-[#ECEEEB]">
          <ProductMedia product={product} className="h-72 w-full md:h-full md:min-h-[460px]" />
          <div className="absolute bottom-4 left-4 rounded-md bg-white/95 px-3 py-1.5 text-xs font-medium text-[#141918] shadow-sm">
            Aisle {product.aisleNumber} · {product.shelfLabel}
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="flex flex-col justify-between p-7">
          <div>
            {/* Quiet metadata line */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6360]">
              <span className="font-medium text-[#155E4B]">{dept.name}</span>
              <span aria-hidden="true">·</span>
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h2
              id="pdp-title"
              className="mt-2 text-2xl font-bold tracking-tight text-[#141918]"
            >
              {product.name}
            </h2>

            {/* Rating & Availability */}
            <div className="mt-2 flex items-center gap-3 text-xs text-[#5A6360]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#141918] tabular-nums">
                <Star className="h-3.5 w-3.5 fill-[#C59D5F] text-[#C59D5F]" />
                {product.rating.toFixed(1)}
              </span>
              <span className="tabular-nums">({product.reviewCount} reviews)</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#155E4B]">
                In Stock ({variant.stock} left)
              </span>
            </div>

            {/* Price & Live Offer Countdown */}
            <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold text-[#155E4B] tabular-nums">
                {formatPrice(pricing.finalPriceINR, currency)}
              </span>
              {pricing.offer && (
                <span className="font-mono text-sm text-[#7A837F] line-through tabular-nums">
                  {formatPrice(pricing.originalPriceINR, currency)}
                </span>
              )}
              <span className="text-xs text-[#5A6360]">{variant.weightText}</span>
            </div>

            {pricing.offer && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg bg-[#141918] px-3 py-2 text-xs text-white">
                <Clock className="h-3.5 w-3.5 text-[#5BD3A8]" />
                <span className="font-semibold text-[#5BD3A8]">{pricing.offer.badgeText}</span>
                <span className="text-white/40">·</span>
                <span>{pricing.offer.title}</span>
                <span className="ml-auto font-mono font-bold tabular-nums">
                  {formatCountdown(pricing.offer.endsAt, nowMs)} left
                </span>
                <span className="w-full text-[11px] text-white/65">
                  {getOfferClosingLabel(pricing.offer.endsAt, nowMs)}
                </span>
              </div>
            )}

            <p className="mt-3 text-sm leading-relaxed text-[#3F4845]">
              {product.shortDesc}
            </p>

            {/* Tags as quiet inline text */}
            <p className="mt-2.5 text-xs text-[#5A6360]">
              Origin: <span className="font-medium text-[#141918]">{product.origin}</span>
              {' · '}
              {product.tags.join(' / ')}
            </p>

            {/* Variant Selector */}
            <div className="mt-5">
              <p className="text-xs font-semibold text-[#141918]">Pack Size</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const active = v.id === variant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#155E4B] bg-[#155E4B]/8 text-[#155E4B]'
                          : 'border-black/12 bg-white text-[#3F4845] hover:border-black/30'
                      }`}
                    >
                      {v.label} · {formatPrice(v.priceINR, currency)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nutrition Facts Compact Table */}
            <div className="mt-5 border-t border-black/8 pt-4">
              <p className="text-xs font-semibold text-[#141918]">Nutrition Overview</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#5A6360]">Energy</dt>
                  <dd className="font-mono font-medium text-[#141918] tabular-nums">
                    {product.nutrition.calories}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5A6360]">Protein</dt>
                  <dd className="font-mono font-medium text-[#141918] tabular-nums">
                    {product.nutrition.protein}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5A6360]">Carbs</dt>
                  <dd className="font-mono font-medium text-[#141918] tabular-nums">
                    {product.nutrition.carbs}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5A6360]">Total Fat</dt>
                  <dd className="font-mono font-medium text-[#141918] tabular-nums">
                    {product.nutrition.fat}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Actions Row */}
          <div className="mt-6 flex flex-col gap-2.5 border-t border-black/8 pt-5">
            <div className="flex items-center gap-3">
              {/* Quantity Stepper */}
              <div className="inline-flex h-11 items-center rounded-lg border border-black/15 bg-white">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="inline-flex h-full w-10 items-center justify-center text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(variant.stock, q + 1))}
                  className="inline-flex h-full w-10 items-center justify-center text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Primary Add to Cart Button */}
              <button
                type="button"
                onClick={handleAdd}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#155E4B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#114B3C] cursor-pointer"
              >
                {added ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <span>
                    Add to Cart · {formatPrice(pricing.finalPriceINR * qty, currency)}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onLocateInStore(product.id);
              }}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-black/12 bg-[#F6F7F5] text-xs font-semibold text-[#141918] transition-colors hover:bg-[#ECEEEB] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-[#155E4B]" />
              <span>Locate on Shelf in 3D Store</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
