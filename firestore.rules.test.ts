/**
 * Phase 0: Payload-First Security Test Suite for VoltSource SA Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads are rejected (PERMISSION_DENIED).
 */
export interface SecurityTestCase {
  id: string;
  title: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Shadow Field Injection on Supplier Create',
    collectionPath: 'suppliers/sup_shadow_1',
    operation: 'create',
    auth: { uid: 'supplier_1', email: 'trade@jhb-electrics.co.za', email_verified: true },
    payload: {
      ownerUid: 'supplier_1',
      name: 'Joburg Cable Co',
      branchCode: 'JHB-01',
      city: 'Johannesburg',
      suburb: 'Selby',
      province: 'Gauteng',
      streetAddress: '14 Eloff St Ext, Selby',
      lat: -26.214,
      lng: 28.041,
      deliveryRadiusKm: 40,
      deliveryFeeZAR: 150,
      freeDeliveryThresholdZAR: 2500,
      sameDayDelivery: true,
      sabsCertified: true,
      rating: 4.8,
      hours: 'Mon-Fri 07:00-17:00',
      isActive: true,
      isVerifiedPartner: true, // Ghost shadow field
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    title: 'Self-Assigned Admin Role on User Profile',
    collectionPath: 'users/user_1',
    operation: 'create',
    auth: { uid: 'user_1', email: 'contractor@sa.co.za', email_verified: true },
    payload: {
      uid: 'user_1',
      displayName: 'Thabo Mokoena',
      role: 'admin', // Disallowed enum
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    title: 'UID Spoofing on Supplier Create',
    collectionPath: 'suppliers/sup_spoof_1',
    operation: 'create',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      ownerUid: 'victim_uid',
      name: 'Spoofed Branch',
      branchCode: 'SPF-01',
      city: 'Durban',
      suburb: 'Umgeni',
      province: 'KwaZulu-Natal',
      streetAddress: '45 Umgeni Rd',
      lat: -29.83,
      lng: 31.02,
      deliveryRadiusKm: 30,
      deliveryFeeZAR: 120,
      freeDeliveryThresholdZAR: 2000,
      sameDayDelivery: true,
      sabsCertified: true,
      rating: 4.5,
      hours: '07:30-16:30',
      isActive: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'Orphaned Inventory Item without Parent Supplier',
    collectionPath: 'inventory/item_orphan_1',
    operation: 'create',
    auth: { uid: 'supplier_1', email: 'trade@jhb-electrics.co.za', email_verified: true },
    payload: {
      supplierId: 'nonexistent_supplier_999',
      ownerUid: 'supplier_1',
      sku: 'CBI-63A',
      name: '63A Earth Leakage',
      brand: 'CBI-electric',
      category: 'switchgear-breakers',
      specs: '63A 30mA Double Pole',
      unit: 'Each',
      priceZAR: 685,
      stockQty: 25,
      isActive: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'Cross-Owner Inventory Hijack',
    collectionPath: 'inventory/item_hijack_1',
    operation: 'create',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      supplierId: 'sup_jhb_selby', // Owned by another user
      ownerUid: 'attacker_uid',
      sku: 'FAKE-01',
      name: 'Hijacked Cable',
      brand: 'Aberdare',
      category: 'cables-wiring',
      specs: '2.5mm Twin & Earth 100m',
      unit: '100m Drum',
      priceZAR: 10,
      stockQty: 100,
      isActive: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    title: 'Price Tampering during Customer Stock Reservation',
    collectionPath: 'inventory/item_1',
    operation: 'update',
    auth: { uid: 'customer_1', email: 'buyer@sa.co.za', email_verified: true },
    payload: {
      stockQty: 9,
      priceZAR: 1, // Unauthorized price change
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    title: 'Negative Stock Exhaustion',
    collectionPath: 'inventory/item_1',
    operation: 'update',
    auth: { uid: 'customer_1', email: 'buyer@sa.co.za', email_verified: true },
    payload: {
      stockQty: -5,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    title: 'Client-Spoofed Timestamp',
    collectionPath: 'suppliers/sup_time_1',
    operation: 'create',
    auth: { uid: 'supplier_1', email: 'trade@jhb-electrics.co.za', email_verified: true },
    payload: {
      ownerUid: 'supplier_1',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    title: 'Path ID Poisoning',
    collectionPath: 'suppliers/bad$id..invalid',
    operation: 'create',
    auth: { uid: 'supplier_1', email: 'trade@jhb-electrics.co.za', email_verified: true },
    payload: { ownerUid: 'supplier_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    title: 'PII Order Scraping via Unfiltered List',
    collectionPath: 'orders',
    operation: 'list',
    auth: { uid: 'random_user', email: 'random@sa.co.za', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    title: 'Terminal Order Reopening',
    collectionPath: 'orders/order_delivered_1',
    operation: 'update',
    auth: { uid: 'supplier_1', email: 'trade@jhb-electrics.co.za', email_verified: true },
    payload: {
      status: 'pending',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    title: 'Unverified Email Write',
    collectionPath: 'orders/order_unverified_1',
    operation: 'create',
    auth: { uid: 'unverified_1', email: 'unverified@sa.co.za', email_verified: false },
    payload: { customerUid: 'unverified_1', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
];
