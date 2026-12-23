import { Product, StoreOffer } from '../types/store';
import { getProductById, PRODUCTS } from './catalog';

export type { StoreOffer };

function atTodayHour(hour: number, minute = 0): number {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  // If that hour already passed today during evening/night testing, push forward safely
  if (d.getTime() <= Date.now() + 5 * 60 * 1000) {
    return Date.now() + (hour % 6 + 2) * 3600 * 1000;
  }
  return d.getTime();
}

function atTomorrowHour(hour: number, minute = 0): number {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

export function buildDefaultOffers(): StoreOffer[] {
  const now = Date.now();
  return [
    // ---- TODAY'S LIVE OFFERS ----
    {
      id: 'offer-produce-flash',
      title: 'Fresh Harvest Flash Deal',
      shortLabel: 'Produce Deal',
      discountPercent: 25,
      department: 'produce',
      aisleNumber: 1,
      productIds: ['prod-gala-apples', 'prod-navel-oranges', 'prod-hass-avocados'],
      featuredProductId: 'prod-gala-apples',
      schedule: 'today',
      startsAt: now - 3600 * 1000,
      endsAt: now + (2 * 3600 + 42 * 60 + 18) * 1000,
      accentHex: '#C83E37',
      badgeText: '25% OFF',
    },
    {
      id: 'offer-bakery-bundle',
      title: 'Evening Bakehouse Saver',
      shortLabel: 'Bakery Deal',
      discountPercent: 20,
      department: 'bakery',
      aisleNumber: 2,
      productIds: ['prod-sourdough-boule', 'prod-butter-croissant', 'prod-french-baguette'],
      featuredProductId: 'prod-sourdough-boule',
      schedule: 'today',
      startsAt: now - 2 * 3600 * 1000,
      endsAt: now + (4 * 3600 + 15 * 60 + 45) * 1000,
      accentHex: '#9C6639',
      badgeText: '20% OFF',
    },
    {
      id: 'offer-dairy-morning',
      title: 'Chilled Essentials Offer',
      shortLabel: 'Dairy Deal',
      discountPercent: 15,
      department: 'dairy',
      aisleNumber: 3,
      productIds: ['prod-whole-milk', 'prod-orange-juice', 'prod-greek-yogurt'],
      featuredProductId: 'prod-orange-juice',
      schedule: 'today',
      startsAt: now - 3 * 3600 * 1000,
      endsAt: atTodayHour(22, 0),
      accentHex: '#2B6CB0',
      badgeText: '15% OFF',
    },
    {
      id: 'offer-pantry-stockup',
      title: 'Pantry Stock-Up Week',
      shortLabel: 'Pantry Deal',
      discountPercent: 18,
      department: 'pantry',
      aisleNumber: 4,
      productIds: ['prod-olive-oil', 'prod-basmati-rice', 'prod-coffee-beans'],
      featuredProductId: 'prod-coffee-beans',
      schedule: 'today',
      startsAt: now - 4 * 3600 * 1000,
      endsAt: now + (9 * 3600 + 14 * 60 + 30) * 1000,
      accentHex: '#155E4B',
      badgeText: '18% OFF',
    },
    {
      id: 'offer-bev-weekend',
      title: 'Cold Brew & Cacao Special',
      shortLabel: 'Snacks Deal',
      discountPercent: 30,
      department: 'beverages',
      aisleNumber: 5,
      productIds: ['prod-cold-brew', 'prod-dark-chocolate', 'prod-kettle-chips'],
      featuredProductId: 'prod-cold-brew',
      schedule: 'today',
      startsAt: now - 3600 * 1000,
      endsAt: now + (5 * 3600 + 6 * 60 + 52) * 1000,
      accentHex: '#B45309',
      badgeText: '30% OFF',
    },

    // ---- TOMORROW'S UPCOMING OFFERS ----
    {
      id: 'offer-tmr-greens',
      title: 'Morning Greens & Tomatoes',
      shortLabel: 'Tomorrow Produce',
      discountPercent: 22,
      department: 'produce',
      aisleNumber: 1,
      productIds: ['prod-vine-tomatoes', 'prod-broccoli'],
      featuredProductId: 'prod-vine-tomatoes',
      schedule: 'tomorrow',
      startsAt: atTomorrowHour(7, 30),
      endsAt: atTomorrowHour(20, 0),
      accentHex: '#2F6F4E',
      badgeText: '22% OFF',
    },
    {
      id: 'offer-tmr-dairy',
      title: 'Artisan Cheese & Butter Day',
      shortLabel: 'Tomorrow Dairy',
      discountPercent: 18,
      department: 'dairy',
      aisleNumber: 3,
      productIds: ['prod-vintage-cheddar', 'prod-cultured-butter'],
      featuredProductId: 'prod-vintage-cheddar',
      schedule: 'tomorrow',
      startsAt: atTomorrowHour(8, 0),
      endsAt: atTomorrowHour(21, 30),
      accentHex: '#346B8C',
      badgeText: '18% OFF',
    },
    {
      id: 'offer-tmr-pasta',
      title: 'Italian Pasta Night Combo',
      shortLabel: 'Tomorrow Pantry',
      discountPercent: 25,
      department: 'pantry',
      aisleNumber: 4,
      productIds: ['prod-fusilli-pasta', 'prod-crushed-tomatoes'],
      featuredProductId: 'prod-fusilli-pasta',
      schedule: 'tomorrow',
      startsAt: atTomorrowHour(9, 0),
      endsAt: atTomorrowHour(22, 0),
      accentHex: '#6C584C',
      badgeText: '25% OFF',
    },
    {
      id: 'offer-tmr-sparkle',
      title: 'Sparkling & Roasted Almonds',
      shortLabel: 'Tomorrow Snacks',
      discountPercent: 20,
      department: 'beverages',
      aisleNumber: 5,
      productIds: ['prod-sparkling-water', 'prod-roasted-almonds'],
      featuredProductId: 'prod-roasted-almonds',
      schedule: 'tomorrow',
      startsAt: atTomorrowHour(10, 0),
      endsAt: atTomorrowHour(22, 30),
      accentHex: '#2B4C59',
      badgeText: '20% OFF',
    },
  ];
}

// Runtime active reference kept in sync by App.tsx so Three.js & helpers always see owner changes
let liveOffersRegistry: StoreOffer[] = buildDefaultOffers();

export function syncLiveOffers(offers: StoreOffer[]): void {
  liveOffersRegistry = offers;
}

export function getLiveOffersRegistry(): StoreOffer[] {
  return liveOffersRegistry;
}

export function getTodayOffers(
  offers: StoreOffer[] = liveOffersRegistry,
  nowMs: number = Date.now(),
): StoreOffer[] {
  return offers.filter((o) => o.schedule === 'today' && o.endsAt > nowMs);
}

export function getTomorrowOffers(offers: StoreOffer[] = liveOffersRegistry): StoreOffer[] {
  return offers.filter((o) => o.schedule === 'tomorrow').sort((a, b) => a.startsAt - b.startsAt);
}

export function formatCountdown(endsAtMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((endsAtMs - nowMs) / 1000));
  if (diffSec === 0) return 'Closed';
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimeShort(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDateTimeShort(ts: number): string {
  return new Date(ts).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getOfferClosingLabel(endsAtMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((endsAtMs - nowMs) / 1000));
  if (diffSec === 0) return 'Offer closed';
  return `Closes at ${formatTimeShort(endsAtMs)}`;
}

export function getActiveOfferForProduct(
  productId: string,
  nowMs: number = Date.now(),
  offers: StoreOffer[] = liveOffersRegistry,
): StoreOffer | null {
  return (
    offers.find(
      (offer) =>
        offer.schedule === 'today' &&
        offer.endsAt > nowMs &&
        offer.productIds.includes(productId),
    ) ?? null
  );
}

export function getDiscountedPriceINR(
  productId: string,
  originalPriceINR: number,
  nowMs: number = Date.now(),
  offers: StoreOffer[] = liveOffersRegistry,
): { finalPriceINR: number; originalPriceINR: number; offer: StoreOffer | null; savingsINR: number } {
  const offer = getActiveOfferForProduct(productId, nowMs, offers);
  if (!offer) {
    return {
      finalPriceINR: originalPriceINR,
      originalPriceINR,
      offer: null,
      savingsINR: 0,
    };
  }
  const finalPriceINR = Math.round(originalPriceINR * (1 - offer.discountPercent / 100));
  return {
    finalPriceINR,
    originalPriceINR,
    offer,
    savingsINR: Math.max(0, originalPriceINR - finalPriceINR),
  };
}

export function getSoonestClosingOffer(
  nowMs: number = Date.now(),
  offers: StoreOffer[] = liveOffersRegistry,
): StoreOffer | null {
  const active = getTodayOffers(offers, nowMs).sort((a, b) => a.endsAt - b.endsAt);
  return active[0] ?? null;
}

export function getOfferProducts(offer: StoreOffer): Product[] {
  return offer.productIds
    .map((id) => getProductById(id))
    .filter((p): p is Product => Boolean(p));
}

export function getOfferStats(
  nowMs: number = Date.now(),
  offers: StoreOffer[] = liveOffersRegistry,
) {
  const activeOffers = getTodayOffers(offers, nowMs);
  const tomorrowOffers = getTomorrowOffers(offers);
  const discountedCount = new Set(activeOffers.flatMap((o) => o.productIds)).size;
  const maxDiscount = activeOffers.reduce((m, o) => Math.max(m, o.discountPercent), 0);
  return {
    activeOfferCount: activeOffers.length,
    tomorrowOfferCount: tomorrowOffers.length,
    totalProducts: PRODUCTS.length,
    discountedCount,
    maxDiscount,
  };
}
