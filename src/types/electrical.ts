export type ElectricalCategory =
  | 'mcb-breakers'
  | 'mccb-breakers'
  | 'db-boards'
  | 'cables-wiring'
  | 'lighting'
  | 'conduit-accessories'
  | 'switchgear-breakers'
  | 'vsd-drives'
  | 'tools-testing';

export const CATEGORY_LABELS: Record<ElectricalCategory, string> = {
  'mcb-breakers': 'MCB Breakers',
  'mccb-breakers': 'MCCB Breakers',
  'db-boards': "DB's",
  'cables-wiring': 'Cables',
  'lighting': 'LED Lights',
  'conduit-accessories': 'Electrical Accessories',
  'switchgear-breakers': 'Switch Gear',
  'vsd-drives': 'VSD Drives',
  'tools-testing': 'Testers & Tools',
};

export const VALIDATION_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  NAME_MAX: 100,
  AUTHOR_NAME_MAX: 80,
  ITEM_NAME_MAX: 140,
  BRANCH_CODE_MAX: 32,
  CITY_MAX: 60,
  SUBURB_MAX: 80,
  PROVINCE_MAX: 50,
  ADDRESS_MAX: 240,
  STREET_ADDRESS_MAX: 180,
  SKU_MAX: 40,
  BRAND_MAX: 60,
  SPECS_MAX: 240,
  UNIT_MAX: 30,
  HOURS_MAX: 80,
  PHONE_MAX: 30,
  EMAIL_MAX: 120,
  PAYMENT_REF_MAX: 64,
  REVIEW_TITLE_MAX: 100,
  REVIEW_COMMENT_MAX: 800,
} as const;

export interface SupplierRecord {
  id: string;
  ownerUid: string;
  name: string;
  branchCode: string;
  city: string;
  suburb: string;
  province: string;
  streetAddress: string;
  lat: number;
  lng: number;
  deliveryRadiusKm: number;
  deliveryFeeZAR: number;
  freeDeliveryThresholdZAR: number;
  sameDayDelivery: boolean;
  sabsCertified: boolean;
  rating: number;
  hours: string;
  isActive: boolean;
  source?: 'firestore' | 'baseline';
}

export interface InventoryItemRecord {
  id: string;
  supplierId: string;
  ownerUid: string;
  supplierName: string;
  sku: string;
  name: string;
  brand: string;
  category: ElectricalCategory;
  specs: string;
  unit: string;
  priceZAR: number;
  stockQty: number;
  city: string;
  suburb: string;
  province: string;
  lat: number;
  lng: number;
  deliveryRadiusKm: number;
  deliveryFeeZAR: number;
  isActive: boolean;
  source?: 'firestore' | 'baseline';
}

export interface EnrichedInventoryItem extends InventoryItemRecord {
  distanceKm: number;
  withinDeliveryZone: boolean;
  supplier?: SupplierRecord;
  effectiveDeliveryFeeZAR: number;
  landedPriceZAR: number;
}

export type OrderStatus = 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
export type PaymentMethod = 'card' | 'instant_eft' | 'trade_eft';
export type PaymentStatus = 'paid' | 'pending_eft' | 'refunded';

export interface OrderRecord {
  id: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  customerLat: number;
  customerLng: number;
  supplierId: string;
  supplierOwnerUid: string;
  supplierName: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPriceZAR: number;
  deliveryFeeZAR: number;
  totalZAR: number;
  distanceKm: number;
  fulfillmentType: 'delivery' | 'pickup';
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DeliverySpeedRating = 'Same-Day' | 'Next-Day' | 'Collection' | 'Delayed';

export interface ReviewRecord {
  id: string;
  authorUid: string;
  authorName: string;
  supplierId: string;
  supplierName: string;
  city: string;
  rating: number;
  deliverySpeed: DeliverySpeedRating;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  source?: 'firestore' | 'baseline';
  displayDate?: string;
}

export interface CustomerLocation {
  label: string;
  city: string;
  suburb: string;
  lat: number;
  lng: number;
}

export interface CartEntry {
  item: EnrichedInventoryItem;
  quantity: number;
}
