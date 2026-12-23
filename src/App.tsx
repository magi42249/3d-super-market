import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { BillingView } from './components/BillingView';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { GuideView } from './components/GuideView';
import { Header } from './components/Header';
import { OrdersView } from './components/OrdersView';
import { OwnerDashboardView } from './components/OwnerDashboardView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { QrOffersView } from './components/QrOffersView';
import { SupermarketCanvas } from './components/SupermarketCanvas';
import { getProductById, PRODUCTS } from './data/catalog';
import { syncLiveOffers } from './data/offers';
import {
  Address,
  CameraPresetId,
  CartItem,
  Currency,
  NavTab,
  Order,
  OrderStatus,
  Product,
  StoreOffer,
  StoreSettings,
} from './types/store';
import { playCheckoutChime, playScanBeep } from './utils/sound';
import {
  loadAddress,
  loadCart,
  loadCurrency,
  loadOffers,
  loadOrders,
  loadOwnerSession,
  loadSettings,
  loadSoundEnabled,
  saveAddress,
  saveCart,
  saveCurrency,
  saveOffers,
  saveOrders,
  saveOwnerSession,
  saveSettings,
  saveSoundEnabled,
} from './utils/storage';

function getInitialTab(): NavTab {
  if (typeof window === 'undefined') return 'store';
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'qr') return 'qr';
  if (view === 'owner') return 'owner';
  if (view === 'catalog') return 'catalog';
  if (view === 'billing') return 'billing';
  if (view === 'orders') return 'orders';
  return 'store';
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() => getInitialTab());
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [orders, setOrders] = useState<Order[]>(() => loadOrders());
  const [offers, setOffers] = useState<StoreOffer[]>(() => {
    const loaded = loadOffers();
    syncLiveOffers(loaded);
    return loaded;
  });
  const [settings, setSettings] = useState<StoreSettings>(() => loadSettings());
  const [ownerAuth, setOwnerAuth] = useState<boolean>(() => loadOwnerSession());
  const [savedAddress, setSavedAddress] = useState<Address>(() => loadAddress());
  const [currency, setCurrency] = useState<Currency>(() => loadCurrency());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());

  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    productId?: string;
    preset?: CameraPresetId;
    token: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => saveCart(cart), [cart]);
  useEffect(() => saveOrders(orders), [orders]);
  useEffect(() => {
    syncLiveOffers(offers);
    saveOffers(offers);
  }, [offers]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveOwnerSession(ownerAuth), [ownerAuth]);
  useEffect(() => saveAddress(savedAddress), [savedAddress]);
  useEffect(() => saveCurrency(currency), [currency]);
  useEffect(() => saveSoundEnabled(soundEnabled), [soundEnabled]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (productId: string, variantId: string, quantity = 1) => {
    const product = getProductById(productId);
    if (!product) return;
    playScanBeep(soundEnabled);

    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === productId && i.variantId === variantId,
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, { productId, variantId, quantity }];
    });

    showToast(`Added ${quantity} × ${product.name}`);
  };

  const handleUpdateQty = (productId: string, variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.variantId === variantId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string, variantId: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantId === variantId)),
    );
  };

  const handlePlaceOrder = (order: Order, address: Address) => {
    playCheckoutChime(soundEnabled);
    setOrders((prev) => [order, ...prev]);
    setSavedAddress(address);
    setCart([]);
    showToast(`Order ${order.id} confirmed`);
  };

  const handleRecordWalkInSale = (sale: Order) => {
    playScanBeep(soundEnabled);
    setOrders((prev) => [sale, ...prev]);
    showToast(`Recorded walk-in sale ${sale.id}`);
  };

  const handleCompleteBill = (order: Order) => {
    playCheckoutChime(soundEnabled);
    setOrders((prev) => [order, ...prev]);
    showToast(`Bill ${order.id} completed`);
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    showToast(`Updated ${orderId} status`);
  };

  const handleReorder = (order: Order) => {
    const added: CartItem[] = [];
    order.items.forEach((snap) => {
      const product = PRODUCTS.find((p) => p.id === snap.productId);
      if (!product) return;
      const variant =
        product.variants.find((v) => v.label === snap.variantLabel) ?? product.variants[0];
      added.push({
        productId: product.id,
        variantId: variant.id,
        quantity: snap.quantity,
      });
    });

    if (added.length > 0) {
      setCart((prev) => {
        const next = [...prev];
        added.forEach((inc) => {
          const idx = next.findIndex(
            (i) => i.productId === inc.productId && i.variantId === inc.variantId,
          );
          if (idx >= 0) {
            next[idx] = { ...next[idx], quantity: next[idx].quantity + inc.quantity };
          } else {
            next.push(inc);
          }
        });
        return next;
      });
      setCartOpen(true);
      showToast('Reordered items into your cart');
    }
  };

  const handleLocateProductIn3D = (productId: string) => {
    setActiveTab('store');
    window.setTimeout(() => {
      setFocusRequest({ productId, token: Date.now() });
    }, 60);
  };

  const handleJumpToAisle = (preset: CameraPresetId) => {
    setActiveTab('store');
    window.setTimeout(() => {
      setFocusRequest({ preset, token: Date.now() });
    }, 60);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#141918]">
      <Header
        activeTab={activeTab}
        cartCount={cartCount}
        onSelectTab={setActiveTab}
        onOpenCart={() => setCartOpen(true)}
      />

      {activeTab === 'store' && (
        <SupermarketCanvas
          offers={offers}
          currency={currency}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((prev) => !prev)}
          focusRequest={focusRequest}
          onSelectProduct={setSelectedProduct}
          onQuickAdd={(pid, vid) => handleAddToCart(pid, vid, 1)}
        />
      )}

      {activeTab === 'catalog' && (
        <CatalogView
          offers={offers}
          currency={currency}
          onChangeCurrency={setCurrency}
          onSelectProduct={setSelectedProduct}
          onQuickAdd={(pid, vid) => handleAddToCart(pid, vid, 1)}
          onLocateInStore={handleLocateProductIn3D}
          onEnter3DStore={() => setActiveTab('store')}
        />
      )}

      {activeTab === 'billing' && (
        <BillingView
          offers={offers}
          orders={orders}
          settings={settings}
          currency={currency}
          onCompleteBill={handleCompleteBill}
          onOpenAllOrders={() => setActiveTab('orders')}
        />
      )}

      {activeTab === 'qr' && (
        <QrOffersView
          offers={offers}
          settings={settings}
          currency={currency}
          onQuickAdd={(pid, vid) => handleAddToCart(pid, vid, 1)}
          onLocateInStore={handleLocateProductIn3D}
        />
      )}

      {activeTab === 'orders' && (
        <OrdersView
          orders={orders}
          currency={currency}
          onReorder={handleReorder}
          onGoToStore={() => setActiveTab('store')}
        />
      )}

      {activeTab === 'owner' && (
        <OwnerDashboardView
          isAuthenticated={ownerAuth}
          orders={orders}
          offers={offers}
          settings={settings}
          currency={currency}
          onLoginSuccess={(pinHash) => {
            if (!settings.ownerPinHash) {
              setSettings((prev) => ({ ...prev, ownerPinHash: pinHash }));
            }
            setOwnerAuth(true);
            showToast('Welcome back, Owner');
          }}
          onLogout={() => {
            setOwnerAuth(false);
            showToast('Logged out of Owner Portal');
          }}
          onUpdateOffers={(next) => {
            setOffers(next);
            showToast('Offers updated across store & QR');
          }}
          onUpdateSettings={(next) => {
            setSettings(next);
            showToast('Store & WhatsApp settings saved');
          }}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onRecordWalkInSale={handleRecordWalkInSale}
          onOpenGuide={() => setActiveTab('guide')}
        />
      )}

      {activeTab === 'guide' && <GuideView onJumpToAisle={handleJumpToAisle} />}

      {/* Product Quick-Inspect & Add Modal */}
      <ProductDetailModal
        product={selectedProduct}
        currency={currency}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onLocateInStore={handleLocateProductIn3D}
      />

      {/* Slide-Over Cart & Real-Life Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        cart={cart}
        currency={currency}
        savedAddress={savedAddress}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
        onViewOrders={() => setActiveTab('orders')}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          className="no-print fixed top-20 right-6 z-50 inline-flex items-center gap-2 rounded-lg bg-[#141918] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
          role="status"
        >
          <Check className="h-3.5 w-3.5 text-[#5BD3A8]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
