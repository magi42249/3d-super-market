import React, { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, MessageCircle, Plus, Printer } from 'lucide-react';
import { formatPrice } from '../data/catalog';
import {
  formatCountdown,
  formatTimeShort,
  getDiscountedPriceINR,
  getOfferClosingLabel,
  getOfferProducts,
  getTodayOffers,
  getTomorrowOffers,
} from '../data/offers';
import { Currency, StoreOffer, StoreSettings } from '../types/store';
import { isValidWhatsAppUrl } from '../utils/crypto';
import { QrCodeCard } from './QrCodeCard';

interface QrOffersViewProps {
  offers: StoreOffer[];
  settings: StoreSettings;
  currency: Currency;
  onQuickAdd: (productId: string, variantId: string) => void;
  onLocateInStore: (productId: string) => void;
}

export const QrOffersView: React.FC<QrOffersViewProps> = ({
  offers,
  settings,
  currency,
  onQuickAdd,
  onLocateInStore,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayOffers = getTodayOffers(offers, nowMs);
  const tomorrowOffers = getTomorrowOffers(offers);
  const safeWaUrl = isValidWhatsAppUrl(settings.whatsappGroupUrl)
    ? settings.whatsappGroupUrl
    : 'https://chat.whatsapp.com/';

  const qrOffersUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?view=qr`
      : 'https://smartmart.store/?view=qr';

  return (
    <main className="mx-auto max-w-[1280px] px-6 py-8">
      {/* Customer Welcome Hero */}
      <section className="rounded-2xl bg-[#141918] px-8 py-8 text-white">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[#5BD3A8]">
              {settings.storeName} · In-Store QR Offer Sheet
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight">
              Today’s Live Deals & Tomorrow’s Preview
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/75">
              {settings.storeAddress} · {settings.storePhone}. Discounts apply automatically at
              checkout and in the 3D supermarket.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-3">
            <a
              href={safeWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#25A244] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E8A38] whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Join WhatsApp Group</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print Offer Poster</span>
            </button>
          </div>
        </div>
      </section>

      {/* Today's Closing Offers */}
      <section className="mt-9">
        <div className="flex items-end justify-between border-b border-black/8 pb-3">
          <div>
            <h2 className="text-xl font-bold text-[#141918]">
              01. Live Offers Closing Today ({todayOffers.length})
            </h2>
            <p className="text-xs text-[#5A6360]">
              Grab these deals before the countdown hits zero.
            </p>
          </div>
        </div>

        {todayOffers.length === 0 ? (
          <div className="mt-4 rounded-xl border border-black/10 bg-white p-8 text-center text-sm text-[#5A6360]">
            All offers for today have closed. Check tomorrow’s upcoming preview below.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {todayOffers.map((offer) => {
              const prods = getOfferProducts(offer);
              return (
                <article
                  key={offer.id}
                  className="flex flex-col justify-between rounded-xl border border-black/10 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#5A6360]">
                        Aisle {offer.aisleNumber} · {getOfferClosingLabel(offer.endsAt, nowMs)}
                      </span>
                      <span
                        className="rounded px-2 py-0.5 font-mono text-xs font-bold text-white"
                        style={{ backgroundColor: offer.accentHex }}
                      >
                        {offer.badgeText}
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-bold text-[#141918]">{offer.title}</h3>

                    <ul className="mt-3 space-y-2 border-t border-black/6 pt-3">
                      {prods.map((p) => {
                        const v0 = p.variants[0];
                        const pricing = getDiscountedPriceINR(p.id, v0.priceINR, nowMs, offers);
                        return (
                          <li key={p.id} className="flex items-center justify-between text-xs">
                            <span className="truncate font-medium text-[#141918] pr-2">
                              {p.name}
                            </span>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono font-bold text-[#155E4B] tabular-nums">
                                {formatPrice(pricing.finalPriceINR, currency)}
                              </span>
                              <span className="font-mono text-[10px] text-[#7A837F] line-through tabular-nums">
                                {formatPrice(pricing.originalPriceINR, currency)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onQuickAdd(p.id, v0.id)}
                                className="no-print inline-flex h-6 w-6 items-center justify-center rounded bg-[#155E4B] text-white hover:bg-[#114B3C] cursor-pointer"
                                title={`Add ${p.name} to cart`}
                                aria-label={`Add ${p.name} to cart`}
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg bg-[#141918] px-3 py-2 text-xs text-white">
                      <span className="inline-flex items-center gap-1.5 text-white/75">
                        <Clock className="h-3.5 w-3.5 text-[#5BD3A8]" />
                        <span>Closes in</span>
                      </span>
                      <span className="font-mono text-sm font-bold text-[#5BD3A8] tabular-nums">
                        {formatCountdown(offer.endsAt, nowMs)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLocateInStore(offer.featuredProductId)}
                      className="no-print inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-black/12 bg-[#F6F7F5] text-xs font-semibold text-[#141918] hover:bg-[#ECEEEB] cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#155E4B]" />
                      <span>Find in 3D Store</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Tomorrow's Upcoming Offers Preview */}
      <section className="mt-12">
        <div className="border-b border-black/8 pb-3">
          <h2 className="text-xl font-bold text-[#141918]">
            02. Coming Tomorrow ({tomorrowOffers.length})
          </h2>
          <p className="text-xs text-[#5A6360]">
            Sneak peek of tomorrow’s scheduled supermarket discounts and closing windows.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {tomorrowOffers.map((offer) => {
            const prods = getOfferProducts(offer);
            return (
              <article
                key={offer.id}
                className="rounded-xl border border-dashed border-black/18 bg-white p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A6360]">
                    <Calendar className="h-3 w-3 text-[#155E4B]" />
                    <span>Aisle {offer.aisleNumber}</span>
                  </span>
                  <span
                    className="rounded px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                    style={{ backgroundColor: offer.accentHex }}
                  >
                    {offer.badgeText}
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-bold text-[#141918]">{offer.title}</h3>
                <p className="mt-1.5 text-xs text-[#5A6360]">
                  {prods.map((p) => p.name).join(' · ')}
                </p>

                <div className="mt-3.5 border-t border-black/6 pt-2.5 text-[11px] text-[#3F4845]">
                  <p>
                    Starts tomorrow: <span className="font-mono font-semibold">{formatTimeShort(offer.startsAt)}</span>
                  </p>
                  <p className="mt-0.5">
                    Closes tomorrow: <span className="font-mono font-semibold">{formatTimeShort(offer.endsAt)}</span>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Printable In-Store QR Posters */}
      <section className="print-receipt mt-12 border-t border-black/8 pt-10">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold text-[#141918]">
            03. Scan In-Store QR Codes
          </h2>
          <p className="mt-1 text-sm text-[#5A6360]">
            Display these scannable QR codes at the entrance and checkout counters.
          </p>
        </div>

        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
          <QrCodeCard
            title="Scan for Live Offers"
            subtitle="Customers scan with any phone camera to see today’s closing deals and tomorrow’s offers."
            value={qrOffersUrl}
            accentHex="#155E4B"
            filename="smartmart-live-offers-qr.png"
            actionLabel="Open 3D Supermarket"
            onAction={() => onLocateInStore(offers[0]?.featuredProductId ?? 'prod-gala-apples')}
          />
          <QrCodeCard
            title={settings.whatsappGroupName}
            subtitle="Scan to join our WhatsApp VIP group for daily morning price drops and flash offer alerts."
            value={safeWaUrl}
            accentHex="#25A244"
            filename="smartmart-whatsapp-group-qr.png"
            actionLabel="Open WhatsApp Group"
            actionHref={safeWaUrl}
          />
        </div>
      </section>
    </main>
  );
};
