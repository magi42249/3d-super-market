import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Printer,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  DELIVERY_SLOTS,
  formatPrice,
  FREE_DELIVERY_THRESHOLD_INR,
  getProductById,
  TAX_RATE,
} from '../data/catalog';
import { getDiscountedPriceINR } from '../data/offers';
import {
  Address,
  CartItem,
  Currency,
  FulfillmentType,
  Order,
  PaymentMethod,
} from '../types/store';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  currency: Currency;
  savedAddress: Address;
  onClose: () => void;
  onUpdateQty: (productId: string, variantId: string, delta: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onPlaceOrder: (order: Order, address: Address) => void;
  onViewOrders: () => void;
}

type CheckoutStep = 'cart' | 'checkout' | 'confirmed';

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  cart,
  currency,
  savedAddress,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onViewOrders,
}) => {
  const [step, setStep] = useState<CheckoutStep>('cart');
  const [fulfillment, setFulfillment] = useState<FulfillmentType>('delivery');
  const [slotId, setSlotId] = useState<string>(DELIVERY_SLOTS[0].id);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [address, setAddress] = useState<Address>(savedAddress);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);

  if (!open) return null;

  const lineItems = cart
    .map((c) => {
      const product = getProductById(c.productId);
      if (!product) return null;
      const variant = product.variants.find((v) => v.id === c.variantId) ?? product.variants[0];
      const pricing = getDiscountedPriceINR(product.id, variant.priceINR);
      return {
        ...c,
        product,
        variant,
        unitPriceINR: pricing.finalPriceINR,
        originalUnitPriceINR: pricing.originalPriceINR,
        offerLabel: pricing.offer?.badgeText ?? null,
        lineTotalINR: pricing.finalPriceINR * c.quantity,
        lineSavingsINR: pricing.savingsINR * c.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotalINR = lineItems.reduce((sum, item) => sum + item.lineTotalINR, 0);
  const totalSavingsINR = lineItems.reduce((sum, item) => sum + item.lineSavingsINR, 0);
  const selectedSlot = DELIVERY_SLOTS.find((s) => s.id === slotId) ?? DELIVERY_SLOTS[0];
  const qualifiesFreeDelivery = subtotalINR >= FREE_DELIVERY_THRESHOLD_INR;
  const deliveryFeeINR =
    fulfillment === 'pickup' || lineItems.length === 0 || qualifiesFreeDelivery
      ? 0
      : selectedSlot.feeINR;
  const taxINR = Math.round(subtotalINR * TAX_RATE);
  const totalINR = subtotalINR + taxINR + deliveryFeeINR;
  const freeDeliveryRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD_INR - subtotalINR);

  const handleClose = () => {
    setErrorMsg(null);
    if (step === 'confirmed') {
      setStep('cart');
    }
    onClose();
  };

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (address.phone.trim().length < 7) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (fulfillment === 'delivery' && (!address.street.trim() || !address.postalCode.trim())) {
      setErrorMsg('Please enter your street address and postal code for delivery.');
      return;
    }

    setErrorMsg(null);
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const order: Order = {
      id: `SM-2026-${randomNum}`,
      createdAt: new Date().toISOString(),
      items: lineItems.map((i) => ({
        productId: i.product.id,
        sku: i.product.sku,
        name: i.product.name,
        brand: i.product.brand,
        variantLabel: i.variant.label,
        quantity: i.quantity,
        unitPriceINR: i.unitPriceINR,
      })),
      subtotalINR,
      discountINR: totalSavingsINR,
      taxINR,
      deliveryFeeINR,
      totalINR,
      currency,
      fulfillment,
      deliverySlot:
        fulfillment === 'pickup'
          ? 'In-Store Pickup · Ready in 25 mins'
          : `${selectedSlot.label} (${selectedSlot.window})`,
      paymentMethod,
      address: { ...address },
      status: 'confirmed',
    };

    onPlaceOrder(order, { ...address });
    setLatestOrder(order);
    setStep('confirmed');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and Checkout"
    >
      <aside
        className="print-receipt flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="no-print flex items-center justify-between border-b border-black/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                aria-label="Back to cart"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="text-lg font-bold text-[#141918]">
              {step === 'cart' && `Your Cart (${lineItems.reduce((s, i) => s + i.quantity, 0)})`}
              {step === 'checkout' && 'Checkout Details'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5A6360] hover:bg-[#F0F2EF] hover:text-[#141918] cursor-pointer"
            aria-label="Close cart drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* STEP 1: CART */}
        {step === 'cart' && (
          <>
            {lineItems.length > 0 && (
              <div className="border-b border-black/8 bg-[#F6F7F5] px-6 py-3">
                <p className="text-xs font-medium text-[#141918]">
                  {qualifiesFreeDelivery
                    ? 'You unlocked free home delivery on this order.'
                    : `Add ${formatPrice(freeDeliveryRemaining, currency)} more for free home delivery.`}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                  <div
                    className="h-full bg-[#155E4B] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (subtotalINR / FREE_DELIVERY_THRESHOLD_INR) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {lineItems.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-10 w-10 text-[#141918]/20" />
                  <h3 className="mt-3 text-base font-semibold text-[#141918]">
                    Your cart is empty
                  </h3>
                  <p className="mt-1 max-w-xs text-sm text-[#5A6360]">
                    Click any product directly on the 3D supermarket shelves or add items from the
                    Shop Catalog.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-5 rounded-lg bg-[#155E4B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-black/8">
                  {lineItems.map(({ product, variant, quantity, lineTotalINR }) => (
                    <li key={`${product.id}-${variant.id}`} className="flex gap-3.5 py-4">
                      <div
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold uppercase tracking-wide"
                        style={{
                          backgroundColor: product.primaryColor,
                          color: product.textColor,
                        }}
                      >
                        {product.brand.slice(0, 6)}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#141918]">
                              {product.name}
                            </p>
                            <p className="text-xs text-[#5A6360]">
                              {variant.label} · Aisle {product.aisleNumber}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id, variant.id)}
                            className="text-[#5A6360] hover:text-[#C83E37] cursor-pointer"
                            aria-label={`Remove ${product.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex h-8 items-center rounded-md border border-black/12 bg-white">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, variant.id, -1)}
                              className="inline-flex h-full w-8 items-center justify-center hover:bg-[#F0F2EF] cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, variant.id, 1)}
                              className="inline-flex h-full w-8 items-center justify-center hover:bg-[#F0F2EF] cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <span className="font-mono text-sm font-semibold text-[#141918] tabular-nums">
                            {formatPrice(lineTotalINR, currency)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {lineItems.length > 0 && (
              <div className="border-t border-black/8 bg-[#F6F7F5] px-6 py-5">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#5A6360]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(subtotalINR, currency)}
                    </span>
                  </div>
                  {totalSavingsINR > 0 && (
                    <div className="flex justify-between font-medium text-[#155E4B]">
                      <span>Live Offer Savings</span>
                      <span className="font-mono tabular-nums">
                        −{formatPrice(totalSavingsINR, currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#5A6360]">
                    <span>Estimated Tax (5%)</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(taxINR, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#5A6360]">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums">
                      {deliveryFeeINR === 0 ? 'Free' : formatPrice(deliveryFeeINR, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-black/10 pt-2.5 text-base font-bold text-[#141918]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(totalINR, currency)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="mt-4 h-11 w-full rounded-lg bg-[#155E4B] text-sm font-semibold text-white transition-colors hover:bg-[#114B3C] cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </>
        )}

        {/* STEP 2: CHECKOUT FORM */}
        {step === 'checkout' && (
          <form onSubmit={handleConfirmOrder} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Fulfillment Switch */}
              <div>
                <p className="text-xs font-semibold text-[#141918]">Fulfillment Method</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillment('delivery')}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      fulfillment === 'delivery'
                        ? 'border-[#155E4B] bg-[#155E4B]/8 text-[#155E4B]'
                        : 'border-black/12 text-[#3F4845]'
                    }`}
                  >
                    <Truck className="h-4 w-4" />
                    <span>Home Delivery</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment('pickup')}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      fulfillment === 'pickup'
                        ? 'border-[#155E4B] bg-[#155E4B]/8 text-[#155E4B]'
                        : 'border-black/12 text-[#3F4845]'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                    <span>Store Pickup</span>
                  </button>
                </div>
              </div>

              {/* Delivery Slot */}
              {fulfillment === 'delivery' && (
                <div>
                  <p className="text-xs font-semibold text-[#141918]">Select Delivery Slot</p>
                  <div className="mt-2 space-y-2">
                    {DELIVERY_SLOTS.map((slot) => {
                      const active = slot.id === slotId;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSlotId(slot.id)}
                          className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#155E4B] bg-[#155E4B]/6'
                              : 'border-black/10 hover:border-black/25'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-semibold text-[#141918]">{slot.label}</p>
                            <p className="text-[11px] text-[#5A6360]">{slot.window}</p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#141918] tabular-nums">
                            {qualifiesFreeDelivery || slot.feeINR === 0
                              ? 'Free'
                              : formatPrice(slot.feeINR, currency)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Customer Contact & Address */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#141918]">Customer Information</p>
                <input
                  type="text"
                  placeholder="Full Name"
                  value={address.fullName}
                  onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                  className="h-10 w-full rounded-lg border border-black/14 px-3 text-sm outline-none focus:border-[#155E4B]"
                />
                <input
                  type="tel"
                  placeholder="Mobile Number"
                  value={address.phone}
                  onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                  className="h-10 w-full rounded-lg border border-black/14 px-3 text-sm outline-none focus:border-[#155E4B]"
                />
                {fulfillment === 'delivery' && (
                  <>
                    <input
                      type="text"
                      placeholder="Street Address, Flat / Door No."
                      value={address.street}
                      onChange={(e) => setAddress({ ...address, street: e.target.value })}
                      className="h-10 w-full rounded-lg border border-black/14 px-3 text-sm outline-none focus:border-[#155E4B]"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="City"
                        value={address.city}
                        onChange={(e) => setAddress({ ...address, city: e.target.value })}
                        className="h-10 w-full rounded-lg border border-black/14 px-3 text-sm outline-none focus:border-[#155E4B]"
                      />
                      <input
                        type="text"
                        placeholder="PIN / Postal Code"
                        value={address.postalCode}
                        onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                        className="h-10 w-full rounded-lg border border-black/14 px-3 font-mono text-sm outline-none focus:border-[#155E4B]"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Payment Method */}
              <div>
                <p className="text-xs font-semibold text-[#141918]">Payment Method</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'upi', label: 'UPI / QR', icon: Smartphone },
                      { id: 'card', label: 'Card', icon: CreditCard },
                      { id: 'cod', label: 'Cash on Del.', icon: Truck },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`flex flex-col items-center gap-1.5 rounded-lg border py-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        paymentMethod === id
                          ? 'border-[#155E4B] bg-[#155E4B]/8 text-[#155E4B]'
                          : 'border-black/12 text-[#3F4845]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="whitespace-nowrap">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <p className="rounded-lg border border-[#C83E37]/25 bg-[#C83E37]/8 px-3 py-2 text-xs font-medium text-[#A12C26]">
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="border-t border-black/8 bg-[#F6F7F5] px-6 py-5">
              <div className="flex justify-between text-base font-bold text-[#141918]">
                <span>Amount Payable</span>
                <span className="font-mono tabular-nums">{formatPrice(totalINR, currency)}</span>
              </div>
              <p className="mt-1 text-[11px] text-[#5A6360]">
                Demo checkout — order and printable receipt are saved locally in your browser.
              </p>
              <button
                type="submit"
                className="mt-3.5 h-11 w-full rounded-lg bg-[#155E4B] text-sm font-semibold text-white transition-colors hover:bg-[#114B3C] cursor-pointer"
              >
                Place Order · {formatPrice(totalINR, currency)}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: ORDER CONFIRMATION & RECEIPT */}
        {step === 'confirmed' && latestOrder && (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto px-6 py-6">
            <div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-8 w-8 text-[#155E4B]" />
                <div>
                  <h3 className="text-lg font-bold text-[#141918]">Thank you for shopping!</h3>
                  <p className="font-mono text-xs text-[#5A6360]">
                    Order {latestOrder.id} · Confirmed
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-black/10 bg-[#F6F7F5] p-4 text-xs">
                <p className="font-semibold text-[#141918]">{latestOrder.deliverySlot}</p>
                <p className="mt-1 text-[#5A6360]">
                  {latestOrder.address.fullName} · {latestOrder.address.phone}
                </p>
                {latestOrder.fulfillment === 'delivery' && (
                  <p className="mt-0.5 text-[#5A6360]">
                    {latestOrder.address.street}, {latestOrder.address.city}{' '}
                    {latestOrder.address.postalCode}
                  </p>
                )}
              </div>

              <div className="mt-5 border-t border-dashed border-black/15 pt-4">
                <p className="text-xs font-semibold text-[#141918]">Itemized Receipt</p>
                <ul className="mt-2.5 space-y-2 text-xs">
                  {latestOrder.items.map((item) => (
                    <li
                      key={`${item.productId}-${item.variantLabel}`}
                      className="flex justify-between gap-2"
                    >
                      <span className="text-[#3F4845]">
                        {item.quantity} × {item.name} ({item.variantLabel})
                      </span>
                      <span className="font-mono font-medium text-[#141918] tabular-nums">
                        {formatPrice(item.unitPriceINR * item.quantity, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3.5 space-y-1 border-t border-dashed border-black/15 pt-3 text-xs">
                  <div className="flex justify-between text-[#5A6360]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(latestOrder.subtotalINR, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#5A6360]">
                    <span>Tax (5%)</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(latestOrder.taxINR, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#5A6360]">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums">
                      {latestOrder.deliveryFeeINR === 0
                        ? 'Free'
                        : formatPrice(latestOrder.deliveryFeeINR, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 text-sm font-bold text-[#141918]">
                    <span>Total Paid ({latestOrder.paymentMethod.toUpperCase()})</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(latestOrder.totalINR, currency)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-black/15 bg-white text-xs font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewOrders();
                }}
                className="h-10 w-full rounded-lg bg-[#155E4B] text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
              >
                View Order History
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
