import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Printer, RotateCcw, ShoppingBag } from 'lucide-react';
import { formatPrice } from '../data/catalog';
import { Currency, Order } from '../types/store';

interface OrdersViewProps {
  orders: Order[];
  currency: Currency;
  onReorder: (order: Order) => void;
  onGoToStore: () => void;
}

const STATUS_LABELS: Record<Order['status'], string> = {
  confirmed: 'Order Confirmed',
  packed: 'Packed & Ready',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
};

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  currency,
  onReorder,
  onGoToStore,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(orders[0]?.id ?? null);

  return (
    <main className="mx-auto max-w-[1040px] px-6 py-10">
      <div className="border-b border-black/8 pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-[#141918]">Order History</h1>
        <p className="mt-1.5 text-sm text-[#5A6360]">
          Review receipts, reorder your usual groceries in one click, or print invoices. Saved
          locally in your browser.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-black/15 bg-white px-8 py-16 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#141918]/20" />
          <h2 className="mt-4 text-lg font-semibold text-[#141918]">No orders placed yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[#5A6360]">
            Add fresh produce, bakery items, or pantry staples in the 3D Store and complete checkout
            to see your receipt here.
          </p>
          <button
            type="button"
            onClick={onGoToStore}
            className="mt-6 rounded-lg bg-[#155E4B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
          >
            Start Shopping in 3D
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const open = expandedId === order.id;
            const dateStr = new Date(order.createdAt).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-xl border border-black/10 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : order.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 text-left hover:bg-[#F9FAF8] cursor-pointer"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6360]">
                      <span className="font-mono font-semibold text-[#141918]">{order.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dateStr}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#155E4B]">
                        {STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#141918]">
                      {order.items.length} line item{order.items.length === 1 ? '' : 's'} ·{' '}
                      {order.deliverySlot}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-mono text-base font-bold text-[#141918] tabular-nums">
                      {formatPrice(order.totalINR, currency)}
                    </span>
                    {open ? (
                      <ChevronUp className="h-4 w-4 text-[#5A6360]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#5A6360]" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="print-receipt border-t border-black/8 bg-[#F9FAF8] px-6 py-5">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                      <div className="md:col-span-2">
                        <p className="text-xs font-semibold text-[#141918]">Items Purchased</p>
                        <ul className="mt-2.5 divide-y divide-black/6 text-sm">
                          {order.items.map((item) => (
                            <li
                              key={`${item.productId}-${item.variantLabel}`}
                              className="flex items-center justify-between py-2"
                            >
                              <div>
                                <span className="font-medium text-[#141918]">{item.name}</span>
                                <span className="ml-2 text-xs text-[#5A6360]">
                                  {item.variantLabel} × {item.quantity}
                                </span>
                              </div>
                              <span className="font-mono text-xs font-semibold text-[#141918] tabular-nums">
                                {formatPrice(item.unitPriceINR * item.quantity, currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <p className="font-semibold text-[#141918]">Customer & Delivery</p>
                          <p className="mt-1 text-[#3F4845]">{order.address.fullName}</p>
                          <p className="text-[#5A6360]">{order.address.phone}</p>
                          {order.fulfillment === 'delivery' && (
                            <p className="mt-0.5 text-[#5A6360]">
                              {order.address.street}, {order.address.city}{' '}
                              {order.address.postalCode}
                            </p>
                          )}
                        </div>

                        <div className="space-y-1 border-t border-black/8 pt-3">
                          <div className="flex justify-between text-[#5A6360]">
                            <span>Subtotal</span>
                            <span className="font-mono tabular-nums">
                              {formatPrice(order.subtotalINR, currency)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#5A6360]">
                            <span>Tax (5%)</span>
                            <span className="font-mono tabular-nums">
                              {formatPrice(order.taxINR, currency)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#5A6360]">
                            <span>Delivery</span>
                            <span className="font-mono tabular-nums">
                              {order.deliveryFeeINR === 0
                                ? 'Free'
                                : formatPrice(order.deliveryFeeINR, currency)}
                            </span>
                          </div>
                          <div className="flex justify-between pt-1.5 text-sm font-bold text-[#141918]">
                            <span>Total ({order.paymentMethod.toUpperCase()})</span>
                            <span className="font-mono tabular-nums">
                              {formatPrice(order.totalINR, currency)}
                            </span>
                          </div>
                        </div>

                        <div className="no-print flex flex-col gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onReorder(order)}
                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#155E4B] text-xs font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Reorder All Items</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-black/14 bg-white text-xs font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Print Receipt</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
