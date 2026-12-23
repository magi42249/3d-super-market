import { Address, CartItem, Currency, Order, StoreOffer, StoreSettings } from '../types/store';
import { buildDefaultOffers } from '../data/offers';

const KEYS = {
  cart: 'smartmart_cart_v1',
  orders: 'smartmart_orders_v1',
  address: 'smartmart_address_v1',
  currency: 'smartmart_currency_v1',
  sound: 'smartmart_sound_v1',
  offers: 'smartmart_offers_v2',
  settings: 'smartmart_settings_v2',
  ownerAuth: 'smartmart_owner_session_v1',
};

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'SmartMart 3D Supermarket',
  ownerName: 'SmartMart Owner',
  ownerEmail: 'magimagilan63@gmail.com',
  storePhone: '+91 98400 12345',
  storeAddress: '42 Anna Salai, T. Nagar, Chennai 600017',
  whatsappGroupName: 'SmartMart Daily Offers VIP',
  whatsappGroupUrl: 'https://chat.whatsapp.com/SmartMartVIPOffers',
  ownerPinHash: '', // Computed asynchronously on first login if empty (defaults to PIN 2026)
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCart(): CartItem[] {
  return safeRead<CartItem[]>(KEYS.cart, []);
}

export function saveCart(cart: CartItem[]): void {
  safeWrite(KEYS.cart, cart);
}

export function loadOrders(): Order[] {
  return safeRead<Order[]>(KEYS.orders, []);
}

export function saveOrders(orders: Order[]): void {
  safeWrite(KEYS.orders, orders);
}

export function loadAddress(): Address {
  return safeRead<Address>(KEYS.address, {
    fullName: '',
    phone: '',
    street: '',
    city: 'Chennai',
    postalCode: '',
  });
}

export function saveAddress(address: Address): void {
  safeWrite(KEYS.address, address);
}

export function loadCurrency(): Currency {
  return safeRead<Currency>(KEYS.currency, 'INR');
}

export function saveCurrency(currency: Currency): void {
  safeWrite(KEYS.currency, currency);
}

export function loadSoundEnabled(): boolean {
  return safeRead<boolean>(KEYS.sound, true);
}

export function saveSoundEnabled(enabled: boolean): void {
  safeWrite(KEYS.sound, enabled);
}

export function loadOffers(): StoreOffer[] {
  const saved = safeRead<StoreOffer[] | null>(KEYS.offers, null);
  if (!saved || !Array.isArray(saved) || saved.length === 0) {
    return buildDefaultOffers();
  }
  return saved;
}

export function saveOffers(offers: StoreOffer[]): void {
  safeWrite(KEYS.offers, offers);
}

export function loadSettings(): StoreSettings {
  const saved = safeRead<Partial<StoreSettings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings: StoreSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadOwnerSession(): boolean {
  return safeRead<boolean>(KEYS.ownerAuth, false);
}

export function saveOwnerSession(loggedIn: boolean): void {
  safeWrite(KEYS.ownerAuth, loggedIn);
}
