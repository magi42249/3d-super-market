export type DepartmentId = 'produce' | 'bakery' | 'dairy' | 'pantry' | 'beverages';

export type CameraPresetId =
  | 'overview'
  | 'produce'
  | 'bakery'
  | 'dairy'
  | 'pantry'
  | 'beverages'
  | 'checkout'
  | 'parking';

export type LightingPreset = 'daylight' | 'evening' | 'night';

export type NavMode = 'orbit' | 'walk';

export type NavTab = 'store' | 'catalog' | 'billing' | 'qr' | 'orders' | 'owner' | 'guide';

export type Currency = 'INR' | 'USD';

export type DietaryTag = 'Organic' | 'Vegan' | 'Local' | 'Fresh Daily' | 'Artisan' | 'Chilled';

export type PackagingShape =
  | 'box'
  | 'bottle'
  | 'jar'
  | 'bag'
  | 'tin'
  | 'carton'
  | 'fruit'
  | 'loaf'
  | 'bar'
  | 'wedge';

export interface ProductVariant {
  id: string;
  label: string;
  priceINR: number;
  weightText: string;
  stock: number;
}

export interface ProductNutrition {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string;
  department: DepartmentId;
  aisleNumber: number;
  shelfLabel: string;
  shortDesc: string;
  origin: string;
  rating: number;
  reviewCount: number;
  tags: DietaryTag[];
  shape: PackagingShape;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  variants: ProductVariant[];
  nutrition: ProductNutrition;
  imageUrl?: string;
}

export interface DepartmentInfo {
  id: DepartmentId;
  name: string;
  aisleNumber: number;
  tagline: string;
  description: string;
  imageUrl: string;
  color: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export type FulfillmentType = 'delivery' | 'pickup';

export type PaymentMethod = 'upi' | 'card' | 'cod';

export type OrderStatus = 'confirmed' | 'packed' | 'out_for_delivery' | 'delivered';

export interface Address {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  postalCode: string;
}

export interface DeliverySlot {
  id: string;
  label: string;
  window: string;
  feeINR: number;
}

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  variantLabel: string;
  quantity: number;
  unitPriceINR: number;
}

export interface Order {
  id: string;
  createdAt: string;
  items: OrderItemSnapshot[];
  subtotalINR: number;
  discountINR?: number;
  taxINR: number;
  deliveryFeeINR: number;
  totalINR: number;
  currency: Currency;
  fulfillment: FulfillmentType;
  deliverySlot: string;
  paymentMethod: PaymentMethod;
  address: Address;
  status: OrderStatus;
  source?: 'online' | 'walkin';
}

export type OfferSchedule = 'today' | 'tomorrow';

export interface StoreOffer {
  id: string;
  title: string;
  shortLabel: string;
  discountPercent: number;
  department: DepartmentId;
  aisleNumber: number;
  productIds: string[];
  featuredProductId: string;
  schedule: OfferSchedule;
  startsAt: number;
  endsAt: number;
  accentHex: string;
  badgeText: string;
}

export interface StoreSettings {
  storeName: string;
  ownerName: string;
  ownerEmail: string;
  storePhone: string;
  storeAddress: string;
  whatsappGroupName: string;
  whatsappGroupUrl: string;
  ownerPinHash: string;
}
