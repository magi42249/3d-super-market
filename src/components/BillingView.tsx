import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Printer,
  Receipt,
  ScanBarcode,
  Search,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import { DEPARTMENTS, formatPrice, PRODUCTS, TAX_RATE } from '../data/catalog';
import { getDiscountedPriceINR } from '../data/offers';
import {
  Currency,
  DepartmentId,
  Order,
  PaymentMethod,
  StoreOffer,
  StoreSettings,
} from '../types/store';

interface BillingViewProps {
  offers: StoreOffer[];
  orders: Order[];
  settings: StoreSettings;
  currency: Currency;
  onCompleteBill: (order: Order) => void;
  onOpenAllOrders: () => void;
}

interface BillLine {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  variantLabel: string;
  originalPriceINR: number;
  unitPriceINR: number;
  offerLabel: string | null;
  quantity: number;
}

export const BillingView: React.FC<BillingViewProps> = ({
  offers,
  orders,
  settings,
  currency,
  onCompleteBill,
  onOpenAllOrders,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [deptFilter, setDeptFilter] = useState<'all' | DepartmentId>('all');
  const [skuSearch, setSkuSearch] = useState('');
  const [lane, setLane] = useState<'Lane 1' | 'Lane 2'>('Lane 1');
  const [cashierName, setCashierName] = useState('Cashier Desk');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [manualDiscountPct, setManualDiscountPct] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [cashTendered, setCashTendered] = useState('');
  const [lines, setLines] = useState<BillLine[]>([]);
  const [completedReceipt, setCompletedReceipt] = useState<Order | null>(null);
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [billTab, setBillTab] = useState<'pos' | 'recent'>('pos');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return PRODUCTS.filter((p) => {
      if (deptFilter !== 'all' && p.department !== deptFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [deptFilter, skuSearch]);

  const subtotalBeforeOffer = lines.reduce(
    (s, l) => s + l.originalPriceINR * l.quantity,
    0,
  );
  const subtotalAfterOffer = lines.reduce((s, l) => s + l.unitPriceINR * l.quantity, 0);
  const offerSavings = Math.max(0, subtotalBeforeOffer - subtotalAfterOffer);
  const clampedManualPct = Math.min(50, Math.max(0, Number(manualDiscountPct) || 0));
  const manualDiscountINR = Math.round(subtotalAfterOffer * (clampedManualPct / 100));
  const taxableINR = Math.max(0, subtotalAfterOffer - manualDiscountINR);
  const taxINR = Math.round(taxableINR * TAX_RATE);
  const grandTotalINR = taxableINR + taxINR;
  const totalSavingsINR = offerSavings + manualDiscountINR;

  const cashTenderNum = Number(cashTendered) || 0;
  const changeDueINR = Math.max(0, cashTenderNum - grandTotalINR);

  // Real scannable UPI payment QR when UPI mode is active
  useEffect(() => {
    if (paymentMethod !== 'upi' || grandTotalINR <= 0) {
      setUpiQrUrl('');
      return;
    }
    const upiUri = `upi://pay?pa=smartmart@upi&pn=${encodeURIComponent(settings.storeName)}&am=${grandTotalINR}&cu=INR&tn=${encodeURIComponent(`${lane} Bill`)}`;
    let active = true;
    QRCode.toDataURL(upiUri, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setUpiQrUrl(url);
      })
      .catch(() => {
        if (active) setUpiQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [paymentMethod, grandTotalINR, settings.storeName, lane]);

  const addProductToBill = (productId: string) => {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return;
    const v0 = product.variants[0];
    const pricing = getDiscountedPriceINR(product.id, v0.priceINR, nowMs, offers);

    setLines((prev) => {
      const idx = prev.findIndex((l) => l.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          brand: product.brand,
          variantLabel: v0.label,
          originalPriceINR: pricing.originalPriceINR,
          unitPriceINR: pricing.finalPriceINR,
          offerLabel: pricing.offer?.badgeText ?? null,
          quantity: 1,
        },
      ];
    });
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (filteredProducts.length > 0) {
      addProductToBill(filteredProducts[0].id);
      setSkuSearch('');
    }
  };

  const updateLineQty = (productId: string, delta: number) => {
    setLines((prev) =>
      prev
        .map((l) => (l.productId === productId ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const handleGenerateBill = () => {
    if (lines.length === 0) return;
    const billNum = `BILL-${Math.floor(10000 + Math.random() * 89999)}`;
    const order: Order = {
      id: billNum,
      createdAt: new Date().toISOString(),
      items: lines.map((l) => ({
        productId: l.productId,
        sku: l.sku,
        name: l.name,
        brand: l.brand,
        variantLabel: l.variantLabel,
        quantity: l.quantity,
        unitPriceINR: l.unitPriceINR,
      })),
      subtotalINR: taxableINR,
      discountINR: totalSavingsINR,
      taxINR,
      deliveryFeeINR: 0,
      totalINR: grandTotalINR,
      currency,
      fulfillment: 'pickup',
      deliverySlot: `${lane} · ${cashierName}`,
      paymentMethod,
      address: {
        fullName: customerName.trim() || 'Walk-In Customer',
        phone: customerPhone.trim() || 'Counter',
        street: settings.storeAddress,
        city: 'Chennai',
        postalCode: '',
      },
      status: 'delivered',
      source: 'walkin',
    };

    onCompleteBill(order);
    setCompletedReceipt(order);
    setLines([]);
    setCashTendered('');
    setManualDiscountPct(0);
    setCustomerName('');
    setCustomerPhone('');
  };

  return (
    <main className="mx-auto max-w-[1400px] px-6 py-7">
      {/* Header Row */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-black/8 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141918]">
            Supermarket POS Billing Counter
          </h1>
          <p className="mt-0.5 text-xs text-[#5A6360]">
            Scan SKU or click products to bill walk-in customers. Live offer discounts apply
            automatically and every bill saves into Today’s Sales.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#EAECE9] p-1">
            <button
              type="button"
              onClick={() => setBillTab('pos')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                billTab === 'pos' ? 'bg-white text-[#141918] shadow-sm' : 'text-[#5A6360]'
              }`}
            >
              POS Counter
            </button>
            <button
              type="button"
              onClick={() => setBillTab('recent')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                billTab === 'recent' ? 'bg-white text-[#141918] shadow-sm' : 'text-[#5A6360]'
              }`}
            >
              Saved Bills ({orders.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenAllOrders}
            className="rounded-lg border border-black/12 bg-white px-3.5 py-2 text-xs font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
          >
            All Orders
          </button>
        </div>
      </div>

      {/* COMPLETED THERMAL RECEIPT VIEW */}
      {completedReceipt && (
        <div className="print-receipt mx-auto mt-6 max-w-md rounded-2xl border border-black/12 bg-white p-6 shadow-md">
          <div className="no-print mb-4 flex items-center gap-2 text-[#155E4B]">
            <CheckCircle2 className="h-5 w-5" />
            <span className="text-sm font-bold">Bill Generated & Saved to Today’s Sales</span>
          </div>

          <div className="border-b border-dashed border-black/20 pb-3 text-center">
            <h2 className="text-lg font-bold text-[#141918]">{settings.storeName}</h2>
            <p className="text-[11px] text-[#5A6360]">{settings.storeAddress}</p>
            <p className="text-[11px] text-[#5A6360]">Ph: {settings.storePhone}</p>
            <p className="mt-2 font-mono text-xs font-semibold text-[#141918]">
              {completedReceipt.id} · {completedReceipt.deliverySlot}
            </p>
            <p className="text-[11px] text-[#5A6360]">
              {new Date(completedReceipt.createdAt).toLocaleString('en-IN')}
            </p>
          </div>

          <table className="mt-3 w-full text-xs">
            <thead>
              <tr className="border-b border-dashed border-black/15 text-left text-[#5A6360]">
                <th className="py-1.5 font-semibold">Item</th>
                <th className="py-1.5 text-center font-semibold">Qty</th>
                <th className="py-1.5 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6">
              {completedReceipt.items.map((item) => (
                <tr key={`${item.productId}-${item.sku}`}>
                  <td className="py-2 pr-2">
                    <p className="font-medium text-[#141918]">{item.name}</p>
                    <p className="font-mono text-[10px] text-[#5A6360]">{item.sku}</p>
                  </td>
                  <td className="py-2 text-center font-mono tabular-nums">{item.quantity}</td>
                  <td className="py-2 text-right font-mono font-semibold tabular-nums">
                    {formatPrice(item.unitPriceINR * item.quantity, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 space-y-1 border-t border-dashed border-black/20 pt-3 text-xs">
            {(completedReceipt.discountINR ?? 0) > 0 && (
              <div className="flex justify-between font-semibold text-[#155E4B]">
                <span>Total Savings (Offers + Disc.)</span>
                <span className="font-mono tabular-nums">
                  −{formatPrice(completedReceipt.discountINR ?? 0, currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#5A6360]">
              <span>Taxable Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatPrice(completedReceipt.subtotalINR, currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#5A6360]">
              <span>GST (5%)</span>
              <span className="font-mono tabular-nums">
                {formatPrice(completedReceipt.taxINR, currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-black/10 pt-2 text-sm font-bold text-[#141918]">
              <span>Paid ({completedReceipt.paymentMethod.toUpperCase()})</span>
              <span className="font-mono tabular-nums">
                {formatPrice(completedReceipt.totalINR, currency)}
              </span>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-[#5A6360]">
            Thank you for shopping at SmartMart! Free Bike & Car Parking outside.
          </p>

          <div className="no-print mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#155E4B] text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={() => setCompletedReceipt(null)}
              className="h-10 flex-1 rounded-lg border border-black/14 bg-white text-xs font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
            >
              New Bill
            </button>
          </div>
        </div>
      )}

      {/* POS COUNTER WORKSPACE */}
      {!completedReceipt && billTab === 'pos' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Barcode Search + Product Quick-Pick Grid */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-black/10 bg-white p-4">
              <div className="relative flex-1 min-w-[220px]">
                <ScanBarcode className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#155E4B]" />
                <input
                  type="search"
                  value={skuSearch}
                  onChange={(e) => setSkuSearch(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Scan barcode SKU (e.g. SM-PR-101) or type item name + Enter"
                  className="h-10 w-full rounded-lg border border-black/14 pr-3 pl-9 text-sm outline-none focus:border-[#155E4B]"
                />
              </div>

              <select
                value={lane}
                onChange={(e) => setLane(e.target.value as 'Lane 1' | 'Lane 2')}
                className="h-10 rounded-lg border border-black/14 px-3 text-xs font-semibold"
              >
                <option value="Lane 1">Checkout Lane 1</option>
                <option value="Lane 2">Checkout Lane 2</option>
              </select>
            </div>

            {/* Department tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EAECE9] p-1">
              <button
                type="button"
                onClick={() => setDeptFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  deptFilter === 'all' ? 'bg-white text-[#141918] shadow-sm' : 'text-[#5A6360]'
                }`}
              >
                All ({PRODUCTS.length})
              </button>
              {DEPARTMENTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDeptFilter(d.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    deptFilter === d.id ? 'bg-white text-[#141918] shadow-sm' : 'text-[#5A6360]'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>

            {/* Quick-Add Product Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredProducts.map((p) => {
                const v0 = p.variants[0];
                const pricing = getDiscountedPriceINR(p.id, v0.priceINR, nowMs, offers);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductToBill(p.id)}
                    className="flex flex-col justify-between rounded-xl border border-black/10 bg-white p-3.5 text-left transition-colors hover:border-[#155E4B] hover:bg-[#F9FCFB] cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#5A6360]">
                        <span className="font-mono">{p.sku}</span>
                        {pricing.offer && (
                          <span className="font-mono font-bold text-[#C83E37]">
                            {pricing.offer.badgeText}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-bold leading-snug text-[#141918]">{p.name}</p>
                      <p className="text-[11px] text-[#5A6360]">{v0.label}</p>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between">
                      <span className="font-mono text-sm font-bold text-[#155E4B] tabular-nums">
                        {formatPrice(pricing.finalPriceINR, currency)}
                      </span>
                      <Plus className="h-3.5 w-3.5 text-[#155E4B]" />
                    </div>
                  </button>
                );
              })}
              {filteredProducts.length === 0 && (
                <div className="col-span-full py-10 text-center text-xs text-[#5A6360]">
                  <Search className="mx-auto mb-2 h-5 w-5 opacity-40" />
                  No matching items found.
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: Active Bill Ticket */}
          <aside className="flex flex-col rounded-2xl border border-black/12 bg-white shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between border-b border-black/8 px-5 py-4">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#155E4B]" />
                <h2 className="text-base font-bold text-[#141918]">
                  Active Bill · {lane}
                </h2>
              </div>
              {lines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLines([])}
                  className="text-xs font-medium text-[#C83E37] hover:underline cursor-pointer"
                >
                  Clear Bill
                </button>
              )}
            </div>

            {/* Optional Walk-In Customer Info */}
            <div className="grid grid-cols-2 gap-2.5 border-b border-black/8 bg-[#F9FAF8] px-5 py-3">
              <input
                type="text"
                placeholder="Customer Name (optional)"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="h-8 rounded border border-black/12 bg-white px-2.5 text-xs outline-none focus:border-[#155E4B]"
              />
              <input
                type="tel"
                placeholder="Phone (optional)"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="h-8 rounded border border-black/12 bg-white px-2.5 font-mono text-xs outline-none focus:border-[#155E4B]"
              />
              <input
                type="text"
                placeholder="Cashier name"
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                className="col-span-2 h-8 rounded border border-black/12 bg-white px-2.5 text-xs outline-none focus:border-[#155E4B]"
              />
            </div>

            {/* Bill Line Items */}
            <div className="max-h-[290px] flex-1 overflow-y-auto px-5 py-2">
              {lines.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#5A6360]">
                  Click any product on the left or scan a SKU to start billing.
                </p>
              ) : (
                <ul className="divide-y divide-black/6">
                  {lines.map((l) => (
                    <li key={l.productId} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#141918]">{l.name}</p>
                        <p className="text-[11px] text-[#5A6360]">
                          {formatPrice(l.unitPriceINR, currency)} × {l.quantity}
                          {l.offerLabel ? ` · ${l.offerLabel}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateLineQty(l.productId, -1)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-black/12 hover:bg-[#F0F2EF] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                          {l.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateLineQty(l.productId, 1)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-black/12 hover:bg-[#F0F2EF] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <span className="w-16 text-right font-mono text-xs font-bold text-[#141918] tabular-nums">
                          {formatPrice(l.unitPriceINR * l.quantity, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((x) => x.productId !== l.productId))}
                          className="text-[#7A837F] hover:text-[#C83E37] cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Totals & Payment Section */}
            <div className="space-y-3 border-t border-black/8 bg-[#F6F7F5] px-5 py-4 rounded-b-2xl">
              <div className="flex items-center justify-between text-xs">
                <label className="text-[#5A6360]" htmlFor="bill-disc">
                  Extra Bill Discount (%)
                </label>
                <input
                  id="bill-disc"
                  type="number"
                  min={0}
                  max={50}
                  value={manualDiscountPct}
                  onChange={(e) => setManualDiscountPct(Number(e.target.value))}
                  className="h-7 w-20 rounded border border-black/14 bg-white px-2 text-right font-mono text-xs"
                />
              </div>

              <div className="space-y-1 text-xs">
                {totalSavingsINR > 0 && (
                  <div className="flex justify-between font-semibold text-[#155E4B]">
                    <span>Savings (Offers + Discount)</span>
                    <span className="font-mono tabular-nums">
                      −{formatPrice(totalSavingsINR, currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#5A6360]">
                  <span>Taxable Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(taxableINR, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5A6360]">
                  <span>GST (5%)</span>
                  <span className="font-mono tabular-nums">{formatPrice(taxINR, currency)}</span>
                </div>
                <div className="flex justify-between border-t border-black/10 pt-2 text-base font-bold text-[#141918]">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(grandTotalINR, currency)}
                  </span>
                </div>
              </div>

              {/* Payment Mode */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'upi', label: 'UPI / QR', icon: Smartphone },
                    { id: 'cod', label: 'Cash', icon: Wallet },
                    { id: 'card', label: 'Card', icon: CreditCard },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                      paymentMethod === id
                        ? 'border-[#155E4B] bg-white text-[#155E4B]'
                        : 'border-black/12 text-[#5A6360]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {paymentMethod === 'cod' && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-white px-3 py-2 text-xs">
                  <input
                    type="number"
                    placeholder="Cash Received (₹)"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    className="w-36 font-mono text-xs outline-none"
                  />
                  <span className="font-mono font-bold text-[#155E4B] tabular-nums">
                    Change: {formatPrice(changeDueINR, currency)}
                  </span>
                </div>
              )}

              {paymentMethod === 'upi' && upiQrUrl && (
                <div className="flex items-center gap-3 rounded-lg border border-black/10 bg-white p-2.5">
                  <img src={upiQrUrl} alt="UPI Payment QR" className="h-16 w-16 rounded border border-black/8" />
                  <div className="text-[11px] text-[#3F4845]">
                    <p className="font-bold text-[#141918]">Scan to Pay Bill</p>
                    <p className="font-mono">{formatPrice(grandTotalINR, currency)} · smartmart@upi</p>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={lines.length === 0}
                onClick={handleGenerateBill}
                className="h-11 w-full rounded-lg bg-[#155E4B] text-sm font-semibold text-white transition-colors hover:bg-[#114B3C] disabled:opacity-45 cursor-pointer"
              >
                Complete Bill & Print Receipt
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* SAVED BILLS TAB */}
      {!completedReceipt && billTab === 'recent' && (
        <div className="mt-6 overflow-hidden rounded-xl border border-black/10 bg-white">
          {orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5A6360]">
              No bills created yet. Generate your first bill in the POS Counter tab.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F7F5] text-[#5A6360]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Bill / Order ID</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Counter / Slot</th>
                  <th className="px-5 py-3 font-semibold">Payment</th>
                  <th className="px-5 py-3 font-semibold">Total</th>
                  <th className="px-5 py-3 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FAFBF9]">
                    <td className="px-5 py-3 font-mono font-bold text-[#141918]">{ord.id}</td>
                    <td className="px-5 py-3 text-[#3F4845]">{ord.address.fullName}</td>
                    <td className="px-5 py-3 text-[#5A6360]">{ord.deliverySlot}</td>
                    <td className="px-5 py-3 font-mono uppercase text-[#5A6360]">
                      {ord.paymentMethod}
                    </td>
                    <td className="px-5 py-3 font-mono font-bold text-[#141918] tabular-nums">
                      {formatPrice(ord.totalINR, currency)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setCompletedReceipt(ord)}
                        className="rounded border border-black/14 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                      >
                        View / Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </main>
  );
};
