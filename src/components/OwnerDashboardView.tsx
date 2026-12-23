import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  Rocket,
  ShieldCheck,
  Terminal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { DEPARTMENTS, formatPrice, PRODUCTS } from '../data/catalog';
import {
  formatCountdown,
  formatTimeShort,
  getTodayOffers,
  getTomorrowOffers,
} from '../data/offers';
import {
  Currency,
  DepartmentId,
  OfferSchedule,
  Order,
  OrderStatus,
  PaymentMethod,
  StoreOffer,
  StoreSettings,
} from '../types/store';
import { DEFAULT_OWNER_PIN, isValidWhatsAppUrl, sha256Hex } from '../utils/crypto';
import { QrCodeCard } from './QrCodeCard';

interface OwnerDashboardViewProps {
  isAuthenticated: boolean;
  orders: Order[];
  offers: StoreOffer[];
  settings: StoreSettings;
  currency: Currency;
  onLoginSuccess: (pinHash: string) => void;
  onLogout: () => void;
  onUpdateOffers: (nextOffers: StoreOffer[]) => void;
  onUpdateSettings: (nextSettings: StoreSettings) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onRecordWalkInSale: (order: Order) => void;
  onOpenGuide: () => void;
}

type OwnerTab = 'sales' | 'offers' | 'qr' | 'whatsapp';

const ACCENT_BY_DEPT: Record<DepartmentId, string> = {
  produce: '#2F6F4E',
  bakery: '#9C6639',
  dairy: '#2B6CB0',
  pantry: '#155E4B',
  beverages: '#B45309',
};

export const OwnerDashboardView: React.FC<OwnerDashboardViewProps> = ({
  isAuthenticated,
  orders,
  offers,
  settings,
  currency,
  onLoginSuccess,
  onLogout,
  onUpdateOffers,
  onUpdateSettings,
  onUpdateOrderStatus,
  onRecordWalkInSale,
  onOpenGuide,
}) => {
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('sales');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Login state
  const [emailInput, setEmailInput] = useState(settings.ownerEmail);
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  // Add Offer Form state
  const [offerSchedule, setOfferSchedule] = useState<OfferSchedule>('today');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDept, setOfferDept] = useState<DepartmentId>('produce');
  const [offerDiscount, setOfferDiscount] = useState(20);
  const [offerCloseTime, setOfferCloseTime] = useState('21:00');
  const [offerStartTime, setOfferStartTime] = useState('08:00');
  const [offerProductIds, setOfferProductIds] = useState<string[]>([]);
  const [offerError, setOfferError] = useState<string | null>(null);

  // Manual Walk-In Sale state
  const [walkInAmount, setWalkInAmount] = useState('');
  const [walkInNote, setWalkInNote] = useState('Counter Walk-In Basket');
  const [walkInPayment, setWalkInPayment] = useState<PaymentMethod>('upi');

  // WhatsApp & Settings state
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinSaved, setPinSaved] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayOffers = useMemo(() => getTodayOffers(offers, nowMs), [offers, nowMs]);
  const tomorrowOffers = useMemo(() => getTomorrowOffers(offers), [offers]);

  // Compute Today's live sales stats from orders placed today
  const salesMetrics = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayOrders = orders.filter((o) => new Date(o.createdAt).getTime() >= startOfToday.getTime());
    const revenueINR = todayOrders.reduce((s, o) => s + o.totalINR, 0);
    const itemsSold = todayOrders.reduce(
      (s, o) => s + o.items.reduce((is, it) => is + it.quantity, 0),
      0,
    );
    const discountsINR = todayOrders.reduce((s, o) => s + (o.discountINR ?? 0), 0);
    const avgOrderINR = todayOrders.length > 0 ? Math.round(revenueINR / todayOrders.length) : 0;

    // Group revenue by payment method
    const byPayment: Record<PaymentMethod, number> = { upi: 0, card: 0, cod: 0 };
    todayOrders.forEach((o) => {
      byPayment[o.paymentMethod] += o.totalINR;
    });

    // Hourly buckets for today (9 AM - 10 PM)
    const hours = [9, 11, 13, 15, 17, 19, 21];
    const buckets = hours.map((h) => ({
      label: h > 12 ? `${h - 12} PM` : h === 12 ? '12 PM' : `${h} AM`,
      amount: 0,
    }));
    todayOrders.forEach((o) => {
      const hr = new Date(o.createdAt).getHours();
      let closest = 0;
      let bestDiff = 99;
      hours.forEach((h, idx) => {
        const diff = Math.abs(hr - h);
        if (diff < bestDiff) {
          bestDiff = diff;
          closest = idx;
        }
      });
      buckets[closest].amount += o.totalINR;
    });
    const maxBucket = Math.max(100, ...buckets.map((b) => b.amount));

    return {
      todayOrders,
      revenueINR,
      itemsSold,
      discountsINR,
      avgOrderINR,
      byPayment,
      buckets,
      maxBucket,
      allTimeRevenueINR: orders.reduce((s, o) => s + o.totalINR, 0),
    };
  }, [orders]);

  const deptProducts = useMemo(
    () => PRODUCTS.filter((p) => p.department === offerDept),
    [offerDept],
  );

  const qrOffersUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?view=qr`
      : 'https://smartmart.store/?view=qr';

  const whatsappBroadcastMessage = useMemo(() => {
    const todayLines = todayOffers.map(
      (o) => `• ${o.badgeText} — ${o.title} (Aisle ${o.aisleNumber}, closes at ${formatTimeShort(o.endsAt)})`,
    );
    const tomorrowLines = tomorrowOffers.map(
      (o) =>
        `• ${o.badgeText} — ${o.title} (Starts ${formatTimeShort(o.startsAt)}, closes ${formatTimeShort(o.endsAt)})`,
    );
    return [
      `*${settings.storeName} — Daily Offers Update*`,
      '',
      '*Closing Today:*',
      ...(todayLines.length > 0 ? todayLines : ['• Check store for fresh daily deals']),
      '',
      '*Coming Tomorrow:*',
      ...(tomorrowLines.length > 0 ? tomorrowLines : ['• Tomorrow offers announced shortly']),
      '',
      `View live countdowns & shop 3D: ${qrOffersUrl}`,
      `Join Group: ${settings.whatsappGroupUrl}`,
    ].join('\n');
  }, [todayOffers, tomorrowOffers, settings, qrOffersUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setLoginError(null);
    try {
      const normalizedEmail = emailInput.trim().toLowerCase();
      if (normalizedEmail !== settings.ownerEmail.trim().toLowerCase()) {
        setLoginError(`Only the registered owner email (${settings.ownerEmail}) can sign in.`);
        setVerifying(false);
        return;
      }
      const enteredHash = await sha256Hex(pinInput);
      const expectedHash = settings.ownerPinHash || (await sha256Hex(DEFAULT_OWNER_PIN));
      if (enteredHash !== expectedHash) {
        setLoginError('Incorrect Owner PIN. Default demo PIN is 2026.');
        setVerifying(false);
        return;
      }
      setPinInput('');
      onLoginSuccess(expectedHash);
    } finally {
      setVerifying(false);
    }
  };

  const handleAddOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTitle.trim()) {
      setOfferError('Enter an offer title.');
      return;
    }
    const chosenProducts =
      offerProductIds.length > 0
        ? offerProductIds
        : deptProducts.slice(0, 2).map((p) => p.id);

    const [closeH, closeM] = offerCloseTime.split(':').map(Number);
    const [startH, startM] = offerStartTime.split(':').map(Number);

    const startDate = new Date();
    const endDate = new Date();
    if (offerSchedule === 'tomorrow') {
      startDate.setDate(startDate.getDate() + 1);
      endDate.setDate(endDate.getDate() + 1);
      startDate.setHours(startH || 8, startM || 0, 0, 0);
      endDate.setHours(closeH || 21, closeM || 0, 0, 0);
    } else {
      startDate.setTime(Date.now());
      endDate.setHours(closeH || 22, closeM || 0, 0, 0);
      if (endDate.getTime() <= Date.now()) {
        endDate.setTime(Date.now() + 3 * 3600 * 1000);
      }
    }

    const deptInfo = DEPARTMENTS.find((d) => d.id === offerDept) ?? DEPARTMENTS[0];
    const newOffer: StoreOffer = {
      id: `offer-${Date.now()}`,
      title: offerTitle.trim(),
      shortLabel: offerTitle.trim().slice(0, 18),
      discountPercent: Math.min(80, Math.max(5, Number(offerDiscount) || 10)),
      department: offerDept,
      aisleNumber: deptInfo.aisleNumber,
      productIds: chosenProducts,
      featuredProductId: chosenProducts[0],
      schedule: offerSchedule,
      startsAt: startDate.getTime(),
      endsAt: endDate.getTime(),
      accentHex: ACCENT_BY_DEPT[offerDept],
      badgeText: `${Math.min(80, Math.max(5, Number(offerDiscount) || 10))}% OFF`,
    };

    onUpdateOffers([newOffer, ...offers]);
    setOfferTitle('');
    setOfferProductIds([]);
    setOfferError(null);
  };

  const handleExtendOffer = (id: string) => {
    onUpdateOffers(
      offers.map((o) =>
        o.id === id ? { ...o, endsAt: Math.max(o.endsAt, Date.now()) + 3600 * 1000 } : o,
      ),
    );
  };

  const handleLaunchTomorrowNow = (id: string) => {
    const endTonight = new Date();
    endTonight.setHours(23, 0, 0, 0);
    const endsAt =
      endTonight.getTime() > Date.now() + 30 * 60 * 1000
        ? endTonight.getTime()
        : Date.now() + 4 * 3600 * 1000;
    onUpdateOffers(
      offers.map((o) =>
        o.id === id ? { ...o, schedule: 'today', startsAt: Date.now(), endsAt } : o,
      ),
    );
  };

  const handleDeleteOffer = (id: string) => {
    onUpdateOffers(offers.filter((o) => o.id !== id));
  };

  const handleAddWalkInSale = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(walkInAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    const sale: Order = {
      id: `POS-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      items: [
        {
          productId: 'walkin-pos',
          sku: 'POS-COUNTER',
          name: walkInNote.trim() || 'In-Store Counter Sale',
          brand: 'SmartMart POS',
          variantLabel: 'Counter',
          quantity: 1,
          unitPriceINR: Math.round(amount),
        },
      ],
      subtotalINR: Math.round(amount),
      discountINR: 0,
      taxINR: 0,
      deliveryFeeINR: 0,
      totalINR: Math.round(amount),
      currency,
      fulfillment: 'pickup',
      deliverySlot: 'Walk-In Checkout Lane',
      paymentMethod: walkInPayment,
      address: {
        fullName: 'Walk-In Customer',
        phone: 'Counter',
        street: settings.storeAddress,
        city: 'Chennai',
        postalCode: '',
      },
      status: 'delivered',
      source: 'walkin',
    };
    onRecordWalkInSale(sale);
    setWalkInAmount('');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftSettings.whatsappGroupUrl && !isValidWhatsAppUrl(draftSettings.whatsappGroupUrl)) {
      setSettingsError(
        'Enter a valid WhatsApp link starting with https://chat.whatsapp.com/ or https://wa.me/',
      );
      return;
    }
    setSettingsError(null);
    onUpdateSettings(draftSettings);
    setSettingsSaved(true);
    window.setTimeout(() => setSettingsSaved(false), 1800);
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) return;
    const hash = await sha256Hex(newPin.trim());
    onUpdateSettings({ ...settings, ownerPinHash: hash });
    setNewPin('');
    setPinSaved(true);
    window.setTimeout(() => setPinSaved(false), 1800);
  };

  const handleCopyBroadcast = async () => {
    try {
      await navigator.clipboard.writeText(whatsappBroadcastMessage);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  // ---- OWNER LOGIN GATE ----
  if (!isAuthenticated) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-64px)] max-w-md flex-col justify-center px-6 py-12">
        <div className="rounded-2xl border border-black/10 bg-white p-8 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#155E4B]/10 text-[#155E4B]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#141918]">
            Owner Portal Login
          </h1>
          <p className="mt-1.5 text-sm text-[#5A6360]">
            Restricted to the SmartMart store owner. Sign in to view today’s sales, manage closing
            & tomorrow’s offers, print QR posters, and update your WhatsApp group.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#141918]" htmlFor="owner-email">
                Owner Email
              </label>
              <input
                id="owner-email"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
                className="mt-1.5 h-10 w-full rounded-lg border border-black/14 px-3 text-sm outline-none focus:border-[#155E4B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141918]" htmlFor="owner-pin">
                Owner PIN
              </label>
              <input
                id="owner-pin"
                type="password"
                inputMode="numeric"
                placeholder="Enter PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                required
                className="mt-1.5 h-10 w-full rounded-lg border border-black/14 px-3 font-mono text-sm tracking-widest outline-none focus:border-[#155E4B]"
              />
            </div>

            {loginError && (
              <p className="rounded-lg border border-[#C83E37]/25 bg-[#C83E37]/8 px-3 py-2 text-xs font-medium text-[#A12C26]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="h-11 w-full rounded-lg bg-[#155E4B] text-sm font-semibold text-white transition-colors hover:bg-[#114B3C] disabled:opacity-60 cursor-pointer"
            >
              {verifying ? 'Checking...' : 'Sign In as Owner'}
            </button>
          </form>

          <div className="mt-5 rounded-lg bg-[#F6F7F5] px-3.5 py-2.5 text-xs text-[#5A6360]">
            <p className="font-semibold text-[#141918]">First-time local access</p>
            <p className="mt-0.5">
              Email: <span className="font-mono">{settings.ownerEmail}</span> · Default PIN:{' '}
              <span className="font-mono font-semibold text-[#141918]">{DEFAULT_OWNER_PIN}</span>
            </p>
            <p className="mt-1 text-[11px]">
              Note: Browser-local lock for single-device preview; change your PIN inside the portal.
            </p>
          </div>
        </div>
      </main>
    );
  }

  const safeWaUrl = isValidWhatsAppUrl(settings.whatsappGroupUrl)
    ? settings.whatsappGroupUrl
    : 'https://chat.whatsapp.com/';

  return (
    <main className="mx-auto max-w-[1320px] px-6 py-8">
      {/* Owner Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-black/8 pb-5">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#155E4B]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Authenticated Owner · {settings.ownerEmail}</span>
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#141918]">
            SmartMart Owner Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/12 bg-white px-3.5 text-xs font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>VS Code Guide</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/12 bg-white px-3.5 text-xs font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </header>

      {/* Owner Section Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg bg-[#EAECE9] p-1 w-fit">
        {(
          [
            { id: 'sales', label: "Today's Sales", icon: TrendingUp },
            { id: 'offers', label: 'Today & Tomorrow Offers', icon: Clock },
            { id: 'qr', label: 'QR Code Posters', icon: QrCode },
            { id: 'whatsapp', label: 'WhatsApp Group & Settings', icon: MessageCircle },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setOwnerTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              ownerTab === id
                ? 'bg-white text-[#141918] shadow-sm'
                : 'text-[#5A6360] hover:text-[#141918]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: TODAY'S SALES */}
      {ownerTab === 'sales' && (
        <div className="mt-7 space-y-6">
          {/* KPI Strip */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-black/10 bg-white p-5">
              <p className="text-xs font-medium text-[#5A6360]">Today’s Total Sales</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#141918] tabular-nums">
                {formatPrice(salesMetrics.revenueINR, currency)}
              </p>
              <p className="mt-1 text-xs text-[#5A6360] tabular-nums">
                {salesMetrics.todayOrders.length} orders today
              </p>
            </div>

            <div className="rounded-xl border border-black/10 bg-white p-5">
              <p className="text-xs font-medium text-[#5A6360]">Items Sold Today</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#141918] tabular-nums">
                {salesMetrics.itemsSold}
              </p>
              <p className="mt-1 text-xs text-[#5A6360] tabular-nums">
                Avg order: {formatPrice(salesMetrics.avgOrderINR, currency)}
              </p>
            </div>

            <div className="rounded-xl border border-black/10 bg-white p-5">
              <p className="text-xs font-medium text-[#5A6360]">Active / Tomorrow Offers</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#155E4B] tabular-nums">
                {todayOffers.length} / {tomorrowOffers.length}
              </p>
              <p className="mt-1 text-xs text-[#5A6360] tabular-nums">
                Discounts given today: {formatPrice(salesMetrics.discountsINR, currency)}
              </p>
            </div>

            <div className="rounded-xl border border-black/10 bg-white p-5">
              <p className="text-xs font-medium text-[#5A6360]">Payment Breakdown (Today)</p>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#5A6360]">UPI</span>
                  <span className="font-mono font-semibold text-[#141918] tabular-nums">
                    {formatPrice(salesMetrics.byPayment.upi, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6360]">Card</span>
                  <span className="font-mono font-semibold text-[#141918] tabular-nums">
                    {formatPrice(salesMetrics.byPayment.card, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6360]">Cash / COD</span>
                  <span className="font-mono font-semibold text-[#141918] tabular-nums">
                    {formatPrice(salesMetrics.byPayment.cod, currency)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Hourly Sales Bar Visual + Quick Walk-In Sale Entry */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-xl border border-black/10 bg-white p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#141918]">Today’s Hourly Sales Flow</h2>
                <span className="font-mono text-xs text-[#5A6360] tabular-nums">
                  All-time: {formatPrice(salesMetrics.allTimeRevenueINR, currency)}
                </span>
              </div>

              <div className="mt-6 flex h-44 items-end gap-3 border-b border-black/8 pb-2">
                {salesMetrics.buckets.map((b) => {
                  const pct = Math.max(4, Math.round((b.amount / salesMetrics.maxBucket) * 100));
                  return (
                    <div key={b.label} className="flex flex-1 flex-col items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold text-[#141918] tabular-nums">
                        {b.amount > 0 ? formatPrice(b.amount, currency) : ''}
                      </span>
                      <div
                        className="w-full max-w-[54px] rounded-t-md bg-[#155E4B] transition-all duration-300"
                        style={{ height: `${b.amount > 0 ? pct : 4}%`, opacity: b.amount > 0 ? 1 : 0.14 }}
                      />
                      <span className="text-[11px] font-medium text-[#5A6360]">{b.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Record Manual Counter Walk-In Sale */}
            <section className="rounded-xl border border-black/10 bg-white p-6">
              <h2 className="text-base font-bold text-[#141918]">Log Counter Walk-In Sale</h2>
              <p className="mt-1 text-xs text-[#5A6360]">
                Add cash or UPI sales made directly at the checkout desk.
              </p>

              <form onSubmit={handleAddWalkInSale} className="mt-4 space-y-3">
                <input
                  type="text"
                  placeholder="Sale note (e.g. Fresh Fruits Basket)"
                  value={walkInNote}
                  onChange={(e) => setWalkInNote(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/14 px-3 text-xs outline-none focus:border-[#155E4B]"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Amount (₹)"
                  value={walkInAmount}
                  onChange={(e) => setWalkInAmount(e.target.value)}
                  required
                  className="h-9 w-full rounded-lg border border-black/14 px-3 font-mono text-sm outline-none focus:border-[#155E4B]"
                />
                <select
                  value={walkInPayment}
                  onChange={(e) => setWalkInPayment(e.target.value as PaymentMethod)}
                  className="h-9 w-full rounded-lg border border-black/14 px-3 text-xs outline-none focus:border-[#155E4B]"
                >
                  <option value="upi">UPI / QR Payment</option>
                  <option value="cod">Cash Counter</option>
                  <option value="card">Card Machine</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#155E4B] text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add to Today’s Sales</span>
                </button>
              </form>
            </section>
          </div>

          {/* Orders & Counter Transactions Table */}
          <section className="overflow-hidden rounded-xl border border-black/10 bg-white">
            <div className="border-b border-black/8 px-6 py-4">
              <h2 className="text-base font-bold text-[#141918]">
                Recent Orders & Sales ({orders.length})
              </h2>
            </div>

            {orders.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5A6360]">
                No sales recorded yet. Place an order in the 3D Store / Catalog or log a counter
                sale above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F5] text-[#5A6360]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Order ID</th>
                      <th className="px-5 py-3 font-semibold">Customer</th>
                      <th className="px-5 py-3 font-semibold">Type</th>
                      <th className="px-5 py-3 font-semibold">Payment</th>
                      <th className="px-5 py-3 font-semibold">Total</th>
                      <th className="px-5 py-3 font-semibold">Fulfillment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/6">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#FAFBF9]">
                        <td className="px-5 py-3 font-mono font-semibold text-[#141918]">
                          {ord.id}
                        </td>
                        <td className="px-5 py-3 text-[#3F4845]">{ord.address.fullName}</td>
                        <td className="px-5 py-3 text-[#5A6360]">
                          {ord.source === 'walkin' ? 'Walk-In Counter' : ord.fulfillment}
                        </td>
                        <td className="px-5 py-3 font-mono uppercase text-[#5A6360]">
                          {ord.paymentMethod}
                        </td>
                        <td className="px-5 py-3 font-mono font-bold text-[#141918] tabular-nums">
                          {formatPrice(ord.totalINR, currency)}
                        </td>
                        <td className="px-5 py-3">
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                            }
                            className="rounded border border-black/14 bg-white px-2 py-1 text-[11px] font-medium text-[#141918]"
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="packed">Packed</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: TODAY & TOMORROW OFFERS MANAGER */}
      {ownerTab === 'offers' && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Closing Today */}
            <section className="rounded-xl border border-black/10 bg-white p-6">
              <h2 className="text-base font-bold text-[#141918]">
                Closing Today ({todayOffers.length})
              </h2>
              <p className="mt-0.5 text-xs text-[#5A6360]">
                Live on the 3D supermarket screens, Catalog, Cart, and Customer QR Offer page.
              </p>

              <div className="mt-4 space-y-3">
                {todayOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/10 bg-[#FAFAF8] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                          style={{ backgroundColor: offer.accentHex }}
                        >
                          {offer.badgeText}
                        </span>
                        <h3 className="text-sm font-bold text-[#141918]">{offer.title}</h3>
                      </div>
                      <p className="mt-1 text-xs text-[#5A6360]">
                        Aisle {offer.aisleNumber} · Closes at{' '}
                        <span className="font-mono font-semibold text-[#141918]">
                          {formatTimeShort(offer.endsAt)}
                        </span>{' '}
                        · Remaining:{' '}
                        <span className="font-mono font-bold text-[#C83E37] tabular-nums">
                          {formatCountdown(offer.endsAt, nowMs)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExtendOffer(offer.id)}
                        className="rounded border border-black/12 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                      >
                        +1 Hour
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOffer(offer.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-black/12 bg-white text-[#5A6360] hover:text-[#C83E37] cursor-pointer"
                        aria-label={`Delete ${offer.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Coming Tomorrow */}
            <section className="rounded-xl border border-black/10 bg-white p-6">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#155E4B]" />
                <h2 className="text-base font-bold text-[#141918]">
                  Tomorrow’s Scheduled Offers ({tomorrowOffers.length})
                </h2>
              </div>

              <div className="mt-4 space-y-3">
                {tomorrowOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-black/18 bg-[#FAFAF8] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                          style={{ backgroundColor: offer.accentHex }}
                        >
                          {offer.badgeText}
                        </span>
                        <h3 className="text-sm font-bold text-[#141918]">{offer.title}</h3>
                      </div>
                      <p className="mt-1 text-xs text-[#5A6360]">
                        Aisle {offer.aisleNumber} · Starts tomorrow{' '}
                        <span className="font-mono font-semibold text-[#141918]">
                          {formatTimeShort(offer.startsAt)}
                        </span>{' '}
                        · Closes{' '}
                        <span className="font-mono font-semibold text-[#141918]">
                          {formatTimeShort(offer.endsAt)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLaunchTomorrowNow(offer.id)}
                        className="inline-flex items-center gap-1 rounded bg-[#155E4B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
                      >
                        <Rocket className="h-3 w-3" />
                        <span>Launch Today</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOffer(offer.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-black/12 bg-white text-[#5A6360] hover:text-[#C83E37] cursor-pointer"
                        aria-label={`Delete ${offer.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Create Offer Form */}
          <section className="h-fit rounded-xl border border-black/10 bg-white p-6">
            <h2 className="text-base font-bold text-[#141918]">Create New Offer</h2>
            <p className="mt-1 text-xs text-[#5A6360]">
              Schedule a deal for today or tomorrow. Updates the 3D Store & QR page immediately.
            </p>

            <form onSubmit={handleAddOffer} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F0F2EF] p-1">
                {(['today', 'tomorrow'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOfferSchedule(s)}
                    className={`rounded-md py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      offerSchedule === s ? 'bg-white text-[#141918] shadow-sm' : 'text-[#5A6360]'
                    }`}
                  >
                    {s === 'today' ? 'Live Today' : 'Tomorrow'}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Offer title (e.g. Morning Milk Combo)"
                value={offerTitle}
                onChange={(e) => setOfferTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-black/14 px-3 text-sm outline-none focus:border-[#155E4B]"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5A6360]">
                    Department
                  </label>
                  <select
                    value={offerDept}
                    onChange={(e) => {
                      setOfferDept(e.target.value as DepartmentId);
                      setOfferProductIds([]);
                    }}
                    className="mt-1 h-9 w-full rounded-lg border border-black/14 px-2 text-xs outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        Aisle {d.aisleNumber}: {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5A6360]">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={80}
                    value={offerDiscount}
                    onChange={(e) => setOfferDiscount(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 font-mono text-xs outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {offerSchedule === 'tomorrow' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5A6360]">
                      Starts At
                    </label>
                    <input
                      type="time"
                      value={offerStartTime}
                      onChange={(e) => setOfferStartTime(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-black/14 px-2 font-mono text-xs"
                    />
                  </div>
                )}
                <div className={offerSchedule === 'today' ? 'col-span-2' : ''}>
                  <label className="block text-[11px] font-semibold text-[#5A6360]">
                    Closes At
                  </label>
                  <input
                    type="time"
                    value={offerCloseTime}
                    onChange={(e) => setOfferCloseTime(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-black/14 px-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-[#5A6360]">
                  Included Products (optional — defaults to top 2)
                </p>
                <div className="mt-1.5 max-h-36 space-y-1 overflow-y-auto rounded-lg border border-black/10 p-2">
                  {deptProducts.map((p) => {
                    const checked = offerProductIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-[#F6F7F5]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setOfferProductIds((prev) =>
                              prev.includes(p.id)
                                ? prev.filter((id) => id !== p.id)
                                : [...prev, p.id],
                            )
                          }
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {offerError && (
                <p className="text-xs font-medium text-[#A12C26]">{offerError}</p>
              )}

              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#155E4B] text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {offerSchedule === 'today' ? 'Publish Live Offer' : 'Schedule for Tomorrow'}
                </span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 3: QR CODE POSTERS */}
      {ownerTab === 'qr' && (
        <div className="mt-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#141918]">
                Printable Supermarket QR Posters
              </h2>
              <p className="text-xs text-[#5A6360]">
                Place these QR codes at your store entrance, produce scale, and billing desk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#155E4B] px-4 text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print Both Posters</span>
            </button>
          </div>

          <div className="print-receipt grid grid-cols-1 gap-6 md:grid-cols-2 max-w-3xl">
            <QrCodeCard
              title="Scan for Today & Tomorrow Offers"
              subtitle="Walk-in customers scan with their phone camera to view live countdowns and tomorrow’s preview."
              value={qrOffersUrl}
              accentHex="#155E4B"
              filename="smartmart-customer-offers-qr.png"
              actionLabel="Preview Customer URL"
              actionHref={qrOffersUrl}
            />
            <QrCodeCard
              title={settings.whatsappGroupName}
              subtitle="Customers scan to join your WhatsApp group and receive daily morning offers."
              value={safeWaUrl}
              accentHex="#25A244"
              filename="smartmart-whatsapp-vip-qr.png"
              actionLabel="Test WhatsApp Link"
              actionHref={safeWaUrl}
            />
          </div>
        </div>
      )}

      {/* TAB 4: WHATSAPP GROUP & OWNER SETTINGS */}
      {ownerTab === 'whatsapp' && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* WhatsApp Group Link + Daily Broadcast Message */}
          <section className="space-y-5">
            <div className="rounded-xl border border-black/10 bg-white p-6">
              <h2 className="text-base font-bold text-[#141918]">
                WhatsApp Group Setup (30 Seconds)
              </h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#3F4845]">
                <li>
                  Open WhatsApp on your phone and tap <strong>New Group</strong> (name it{' '}
                  <em>{settings.whatsappGroupName}</em>).
                </li>
                <li>
                  Open Group Info → <strong>Invite via link</strong> → <strong>Copy link</strong>.
                </li>
                <li>
                  Paste that link into the <strong>WhatsApp Group Invite Link</strong> box on the
                  right and save — your QR Poster & Customer Offer page update instantly.
                </li>
              </ol>
            </div>

            <div className="rounded-xl border border-black/10 bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#141918]">
                  Daily Offers Broadcast Message
                </h2>
                <button
                  type="button"
                  onClick={handleCopyBroadcast}
                  className="inline-flex items-center gap-1 rounded border border-black/12 px-2.5 py-1 text-[11px] font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                >
                  {copiedMsg ? <Check className="h-3.5 w-3.5 text-[#155E4B]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedMsg ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>
              <pre className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-[#141918] p-4 font-sans text-xs leading-relaxed text-white/90">
                {whatsappBroadcastMessage}
              </pre>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(whatsappBroadcastMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#25A244] text-xs font-semibold text-white hover:bg-[#1E8A38]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Share Directly to WhatsApp</span>
              </a>
            </div>
          </section>

          {/* Store Profile, Invite Link & Owner PIN */}
          <section className="space-y-5">
            <form
              onSubmit={handleSaveSettings}
              className="space-y-3.5 rounded-xl border border-black/10 bg-white p-6"
            >
              <h2 className="text-base font-bold text-[#141918]">Store & WhatsApp Settings</h2>

              <div>
                <label className="block text-xs font-semibold text-[#141918]">Store Name</label>
                <input
                  type="text"
                  value={draftSettings.storeName}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, storeName: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141918]">
                  WhatsApp Group Name
                </label>
                <input
                  type="text"
                  value={draftSettings.whatsappGroupName}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, whatsappGroupName: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141918]">
                  WhatsApp Group Invite Link
                </label>
                <input
                  type="url"
                  placeholder="https://chat.whatsapp.com/..."
                  value={draftSettings.whatsappGroupUrl}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, whatsappGroupUrl: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#141918]">Store Phone</label>
                  <input
                    type="text"
                    value={draftSettings.storePhone}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, storePhone: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#141918]">Owner Email</label>
                  <input
                    type="email"
                    value={draftSettings.ownerEmail}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, ownerEmail: e.target.value })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141918]">Store Address</label>
                <input
                  type="text"
                  value={draftSettings.storeAddress}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, storeAddress: e.target.value })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-black/14 px-3 text-xs"
                />
              </div>

              {settingsError && (
                <p className="text-xs font-medium text-[#A12C26]">{settingsError}</p>
              )}

              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#155E4B] text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
              >
                {settingsSaved ? <Check className="h-4 w-4" /> : null}
                <span>{settingsSaved ? 'Saved & Synced' : 'Save Store & WhatsApp Settings'}</span>
              </button>
            </form>

            <form
              onSubmit={handleChangePin}
              className="space-y-3 rounded-xl border border-black/10 bg-white p-6"
            >
              <h2 className="text-base font-bold text-[#141918]">Change Owner PIN</h2>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  minLength={4}
                  placeholder="New 4+ digit PIN"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-black/14 px-3 font-mono text-sm"
                />
                <button
                  type="submit"
                  className="h-9 rounded-lg border border-black/14 bg-[#F6F7F5] px-4 text-xs font-semibold text-[#141918] hover:bg-[#ECEEEB] cursor-pointer"
                >
                  {pinSaved ? 'Updated' : 'Update PIN'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};
