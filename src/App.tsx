import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  Check,
  MapPin,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { OrderDrawer } from './components/OrderDrawer';
import { PolicyModal, PolicyTopic } from './components/PolicyModal';
import { ProductVisual } from './components/ProductVisual';
import { ReviewsSection } from './components/ReviewsSection';
import { StockedCategoriesSection } from './components/StockedCategoriesSection';
import { SupplierPortal } from './components/SupplierPortal';
import {
  BASELINE_REVIEWS,
  BASELINE_SUPPLIERS,
  formatZAR,
  haversineKm,
  HERO_WAREHOUSE_IMAGE,
  SA_CITY_PRESETS,
} from './data/saCatalog';
import { auth, db, googleProvider } from './firebase';
import { handleFirestoreError, OperationType } from './lib/firestoreError';
import {
  CartEntry,
  CATEGORY_LABELS,
  CustomerLocation,
  ElectricalCategory,
  EnrichedInventoryItem,
  InventoryItemRecord,
  OrderRecord,
  ReviewRecord,
  SupplierRecord,
} from './types/electrical';

const QUICK_SEARCH_TERMS = [
  '2.5mm twin & earth',
  'MCB breaker',
  'MCCB',
  'VSD drive',
  'LED floodlight',
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cloudSuppliers, setCloudSuppliers] = useState<SupplierRecord[]>([]);
  const [cloudInventory, setCloudInventory] = useState<InventoryItemRecord[]>([]);
  const [cloudReviews, setCloudReviews] = useState<ReviewRecord[]>([]);
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [supplierOrders, setSupplierOrders] = useState<OrderRecord[]>([]);

  const [customerLocation, setCustomerLocation] = useState<CustomerLocation>(SA_CITY_PRESETS[0]);

  // Search & Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ElectricalCategory>('all');
  const [sortBy, setSortBy] = useState<'landed' | 'distance' | 'stock'>('landed');
  const [deliverableOnly, setDeliverableOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(true);
  const [quickAddCategory, setQuickAddCategory] = useState<ElectricalCategory | null>(null);
  const [quickAddSignal, setQuickAddSignal] = useState(0);

  // Online Shopping Cart (persisted in localStorage), Official Policies & Mobile Nav
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerInitialTab, setDrawerInitialTab] = useState<'bag' | 'orders'>('bag');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [policyTopic, setPolicyTopic] = useState<PolicyTopic | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);


  useEffect(() => {
    const canonicalUrl = window.location.origin + window.location.pathname;
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = canonicalUrl;

    let ogUrl = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null;
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;

    const ldScript = document.querySelector('script[type="application/ld+json"]');
    if (ldScript && ldScript.textContent) {
      try {
        const parsed = JSON.parse(ldScript.textContent) as Record<string, unknown>;
        parsed.url = canonicalUrl;
        ldScript.textContent = JSON.stringify(parsed);
      } catch {
        // Leave static JSON-LD untouched if malformed
      }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        try {
          await setDoc(
            doc(db, 'users', nextUser.uid),
            {
              uid: nextUser.uid,
              displayName: (nextUser.displayName || 'SA Trade User').slice(0, 100),
              role: 'customer',
              preferredCity: customerLocation.city.slice(0, 60),
              preferredAddress: customerLocation.label.slice(0, 240),
              preferredLat: customerLocation.lat,
              preferredLng: customerLocation.lng,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch {
          // Profile merge is best-effort; ignore if immutable createdAt triggers rule on repeat login
        }
      }
    });
    return () => unsub();
  }, []);

  // Real-time Firestore subscriptions for active suppliers & inventory
  useEffect(() => {
    const supQuery = query(collection(db, 'suppliers'), where('isActive', '==', true));
    const unsubSuppliers = onSnapshot(
      supQuery,
      (snap) => {
        const rows: SupplierRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<SupplierRecord, 'id'>),
          id: d.id,
          source: 'firestore',
        }));
        setCloudSuppliers(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'suppliers');
      }
    );

    const invQuery = query(collection(db, 'inventory'), where('isActive', '==', true));
    const unsubInventory = onSnapshot(
      invQuery,
      (snap) => {
        const rows: InventoryItemRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<InventoryItemRecord, 'id'>),
          id: d.id,
          source: 'firestore',
        }));
        setCloudInventory(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'inventory');
      }
    );

    const revQuery = query(collection(db, 'reviews'), where('isPublished', '==', true));
    const unsubReviews = onSnapshot(
      revQuery,
      (snap) => {
        const rows: ReviewRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<ReviewRecord, 'id'>),
          id: d.id,
          source: 'firestore',
          displayDate: 'Verified Submission',
        }));
        setCloudReviews(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'reviews');
      }
    );

    return () => {
      unsubSuppliers();
      unsubInventory();
      unsubReviews();
    };
  }, []);

  // Authenticated user order feeds
  useEffect(() => {
    if (!authReady || !user) {
      setCustomerOrders([]);
      setSupplierOrders([]);
      return;
    }

    const qCust = query(collection(db, 'orders'), where('customerUid', '==', user.uid));
    const unsubCust = onSnapshot(
      qCust,
      (snap) => {
        setCustomerOrders(
          snap.docs.map((d) => ({ ...(d.data() as Omit<OrderRecord, 'id'>), id: d.id }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    const qSup = query(collection(db, 'orders'), where('supplierOwnerUid', '==', user.uid));
    const unsubSup = onSnapshot(
      qSup,
      (snap) => {
        setSupplierOrders(
          snap.docs.map((d) => ({ ...(d.data() as Omit<OrderRecord, 'id'>), id: d.id }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => {
      unsubCust();
      unsubSup();
    };
  }, [authReady, user]);

  const hasCloudSuppliers = cloudSuppliers.length > 0;
  const activeSuppliers = hasCloudSuppliers ? cloudSuppliers : BASELINE_SUPPLIERS;
  const activeInventory = useMemo(
    () => cloudInventory.filter((item) => (item.category as string) !== 'solar-inverters'),
    [cloudInventory]
  );

  const handleJumpToAddItem = useCallback((category: ElectricalCategory) => {
    setQuickAddCategory(category);
    setQuickAddSignal((n) => n + 1);
    document.getElementById('supplier-portal')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const activeReviews = useMemo(() => {
    const cloudIds = new Set(cloudReviews.map((r) => r.id));
    return [...cloudReviews, ...BASELINE_REVIEWS.filter((b) => !cloudIds.has(b.id))];
  }, [cloudReviews]);

  const mergedOrders = useMemo(() => {
    const byId: Record<string, OrderRecord> = {};
    for (const o of customerOrders) byId[o.id] = o;
    for (const o of supplierOrders) byId[o.id] = o;
    return Object.values(byId);
  }, [customerOrders, supplierOrders]);

  const enrichedItems = useMemo<EnrichedInventoryItem[]>(() => {
    const supplierById: Record<string, SupplierRecord> = {};
    for (const sup of activeSuppliers) {
      supplierById[sup.id] = sup;
    }

    return activeInventory.map((item) => {
      const sup = supplierById[item.supplierId];
      const lat = sup?.lat ?? item.lat;
      const lng = sup?.lng ?? item.lng;
      const radius = sup?.deliveryRadiusKm ?? item.deliveryRadiusKm;
      const baseFee = sup?.deliveryFeeZAR ?? item.deliveryFeeZAR;
      const freeThreshold = sup?.freeDeliveryThresholdZAR ?? 3000;
      const distanceKm = haversineKm(customerLocation.lat, customerLocation.lng, lat, lng);
      const withinDeliveryZone = distanceKm <= radius;
      const effectiveDeliveryFeeZAR = item.priceZAR >= freeThreshold ? 0 : baseFee;

      return {
        ...item,
        supplier: sup,
        distanceKm,
        withinDeliveryZone,
        effectiveDeliveryFeeZAR,
        landedPriceZAR: item.priceZAR + effectiveDeliveryFeeZAR,
      };
    });
  }, [activeInventory, activeSuppliers, customerLocation]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = enrichedItems.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (deliverableOnly && !item.withinDeliveryZone) {
        return false;
      }
      if (inStockOnly && item.stockQty <= 0) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.brand} ${item.sku} ${item.specs} ${item.supplierName} ${item.suburb} ${item.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'distance') return a.distanceKm - b.distanceKm;
      if (sortBy === 'stock') return b.stockQty - a.stockQty;
      return a.landedPriceZAR - b.landedPriceZAR;
    });
  }, [enrichedItems, selectedCategory, deliverableOnly, inStockOnly, searchQuery, sortBy]);

  const kpiStats = useMemo(() => {
    const stockedCount = enrichedItems.filter((i) => i.stockQty > 0).length;
    const inRangeSuppliers = activeSuppliers.filter(
      (s) => haversineKm(customerLocation.lat, customerLocation.lng, s.lat, s.lng) <= s.deliveryRadiusKm
    ).length;
    return {
      stockedCount,
      totalSuppliers: activeSuppliers.length,
      inRangeSuppliers,
    };
  }, [enrichedItems, activeSuppliers, customerLocation]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign in failed:', err);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);


  useEffect(() => {
    if (enrichedItems.length === 0) return;
    if (!cartHydrated) {
      try {
        const raw = localStorage.getItem('nasaelectricalsa_cart_v1');
        if (raw) {
          const saved = JSON.parse(raw) as Array<{ itemId: string; quantity: number }>;
          if (Array.isArray(saved)) {
            const byId: Record<string, EnrichedInventoryItem> = {};
            for (const item of enrichedItems) byId[item.id] = item;
            const restored: CartEntry[] = [];
            for (const entry of saved) {
              const found = byId[entry.itemId];
              if (found && found.stockQty > 0 && entry.quantity > 0) {
                restored.push({
                  item: found,
                  quantity: Math.min(found.stockQty, Math.round(entry.quantity)),
                });
              }
            }
            if (restored.length > 0) {
              setCart(restored);
            }
          }
        }
      } catch {
        // Ignore malformed localStorage cart data
      }
      setCartHydrated(true);
      return;
    }

    // Keep active cart items synchronized with live Firestore prices, stock, and distances
    setCart((prev) => {
      if (prev.length === 0) return prev;
      const byId: Record<string, EnrichedInventoryItem> = {};
      for (const item of enrichedItems) byId[item.id] = item;
      const next: CartEntry[] = [];
      for (const c of prev) {
        const live = byId[c.item.id];
        if (live && live.stockQty > 0) {
          next.push({ item: live, quantity: Math.min(live.stockQty, c.quantity) });
        }
      }
      return next;
    });
  }, [enrichedItems, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      const compact = cart.map((c) => ({ itemId: c.item.id, quantity: c.quantity }));
      localStorage.setItem('nasaelectricalsa_cart_v1', JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, cartHydrated]);

  const handleAddToCart = (item: EnrichedInventoryItem) => {
    if (item.stockQty <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.item.id === item.id
            ? { ...c, item, quantity: Math.min(item.stockQty, c.quantity + 1) }
            : c
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
    setRecentlyAddedId(item.id);
    setTimeout(() => setRecentlyAddedId((curr) => (curr === item.id ? null : curr)), 1200);
  };

  const handleUpdateCartQty = (itemId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.item.id !== itemId));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.item.id === itemId
          ? { ...c, quantity: Math.min(c.item.stockQty, nextQty) }
          : c
      )
    );
  };


  const totalBagCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const cartSubtotalZAR = cart.reduce((sum, entry) => sum + entry.item.priceZAR * entry.quantity, 0);

  return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">

        {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <a
              href="#"
              className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              NasaElectricalSA.com
            </a>

            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a
                href="#stocked-items"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Items We Stock
              </a>
              <a
                href="#find-items"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Live Stock
              </a>
              <a
                href="#reviews"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Reviews
              </a>
              <a
                href="#supplier-portal"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Suppliers
              </a>
              <a
                href="#about-us"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                About Us
              </a>
              <a
                href="#contact"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Contact Us
              </a>
            </nav>

            <div className="shrink-0 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerInitialTab('bag');
                  setDrawerOpen(true);
                }}
                aria-label={`Open shopping cart with ${totalBagCount} items`}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">
                  Cart ({totalBagCount})
                  {totalBagCount > 0 ? ` · ${formatZAR(cartSubtotalZAR)}` : ''}
                </span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="lg:hidden p-2 text-slate-700 hover:text-slate-900 rounded-md border border-slate-200"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-slate-200 bg-white px-6 py-3 flex flex-col gap-2.5 text-sm font-medium text-slate-700">
              <a
                href="#stocked-items"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-slate-900"
              >
                Items We Stock
              </a>
              <a
                href="#find-items"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-slate-900"
              >
                Live Stock
              </a>
              <a
                href="#reviews"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-slate-900"
              >
                Reviews
              </a>
              <a
                href="#supplier-portal"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-slate-900"
              >
                Supplier Portal
              </a>
              <a
                href="#about-us"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-slate-900"
              >
                About Us
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-slate-900"
              >
                Contact Us
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDrawerInitialTab('bag');
                  setDrawerOpen(true);
                }}
                className="py-1 text-left text-amber-700 font-semibold"
              >
                Shopping Cart ({totalBagCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDrawerInitialTab('orders');
                  setDrawerOpen(true);
                }}
                className="py-1 text-left text-slate-800 font-medium"
              >
                My Orders ({customerOrders.length})
              </button>
            </div>
          )}
        </header>

        <main className="flex-1">
          {/* Hero Split Section + Location & Catalog Search */}
          <section className="bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-between gap-6">
                  <div>
                    <p className="text-xs font-medium text-amber-700 mb-3">
                      South Africa Wholesale Network · SABS &amp; SANS 10142-1 Stock
                    </p>
                    <h1
                      className="font-display font-bold text-slate-900 tracking-tight leading-[1.08] text-balance max-w-2xl"
                      style={{ fontSize: 'clamp(2.25rem, 3.6vw, 3.35rem)' }}
                    >
                      Real-time electrical stock from your closest suppliers.
                    </h1>
                    <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl">
                      Search live electrical branch stock across South Africa. Compare real-time warehouse quantities, low ZAR trade pricing, and same-day delivery coverage across Johannesburg, Pretoria, Durban, Cape Town, and regional hubs.
                    </p>
                  </div>

                  {/* Location & Quick Catalog Search Panel */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <MapPin className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>Delivering to:</span>
                        <select
                          aria-label="Select South African delivery location"
                          value={customerLocation.label}
                          onChange={(e) => {
                            const found = SA_CITY_PRESETS.find((p) => p.label === e.target.value);
                            if (found) setCustomerLocation(found);
                          }}
                          className="bg-white border border-slate-200 rounded px-2.5 py-1 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                        >
                          {SA_CITY_PRESETS.map((loc) => (
                            <option key={loc.label} value={loc.label}>
                              {loc.label}
                            </option>
                          ))}
                          {!SA_CITY_PRESETS.some((p) => p.label === customerLocation.label) && (
                            <option value={customerLocation.label}>
                              {customerLocation.label}
                            </option>
                          )}
                        </select>
                      </div>

                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        Live ZAR delivery rates &amp; branch distances
                      </span>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setSelectedCategory('all');
                        document
                          .getElementById('find-items')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="flex flex-col sm:flex-row gap-2.5"
                    >
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-amber-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search cables, MCBs, MCCBs, DB boards, LED lights, VSD drives..."
                          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-600"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-5 py-2.5 text-sm font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        Search Stock
                      </button>
                    </form>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500">Popular:</span>
                      {QUICK_SEARCH_TERMS.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            setSelectedCategory('all');
                            setSearchQuery(term);
                            document
                              .getElementById('find-items')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="text-xs text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded px-2.5 py-1 transition-colors"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="relative h-72 lg:h-full min-h-[320px] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={HERO_WAREHOUSE_IMAGE}
                      alt="South African electrical wholesale trade counter and copper cable racking"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                      <p className="text-xs font-medium text-amber-300">
                        Live Trade Counter Sync
                      </p>
                      <p className="text-sm font-medium text-white/95 mt-1">
                        Verified stock levels and local dispatch windows across 9 regional electrical depots.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-Column Full-Width KPI Strip */}
              <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <div className="text-xs text-slate-500">Live Stocked SKUs</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
                    {kpiStats.stockedCount}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">SA Wholesale Branches</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
                    {kpiStats.totalSuppliers}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Delivering to {customerLocation.suburb}</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-700">
                    {kpiStats.inRangeSuppliers}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Local Dispatch Window</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
                    Same-Day
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Electrical Items We Stock — Core Trade Departments */}
          <StockedCategoriesSection
            items={enrichedItems}
            activeCategory={selectedCategory}
            onSelectCategory={(cat) => {
              setSearchQuery('');
              setSelectedCategory(cat);
            }}
            onAddItemInCategory={handleJumpToAddItem}
          />

          {/* Real-Time Inventory Grid */}
          <section id="find-items" className="py-12">
            <div className="max-w-7xl mx-auto px-6">

              {/* Catalog Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === 'all'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      All Items
                    </button>
                    {(Object.keys(CATEGORY_LABELS) as ElectricalCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                          selectedCategory === cat
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter SKU, brand, cable..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-48 focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-xs">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                    <select
                      aria-label="Sort electrical items"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as 'landed' | 'distance' | 'stock')}
                      className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <option value="landed">Lowest Total Price</option>
                      <option value="distance">Closest Supplier</option>
                      <option value="stock">Highest Live Stock</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeliverableOnly((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      deliverableOnly
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Delivers to Me
                  </button>

                  <button
                    type="button"
                    onClick={() => setInStockOnly((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      inStockOnly
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    In Stock Only
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawerInitialTab('orders');
                      setDrawerOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">My Orders ({customerOrders.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawerInitialTab('bag');
                      setDrawerOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">Shopping Cart ({totalBagCount})</span>
                  </button>
                </div>
              </div>

              {/* Product Grid */}
              {filteredItems.length === 0 ? (
                activeInventory.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                    <p className="text-base font-semibold text-slate-900">
                      No live electrical items stocked yet
                    </p>
                    <p className="text-sm text-slate-500 mt-1.5 mb-5 max-w-xl mx-auto leading-relaxed">
                      All pre-loaded stock has been removed. Add your own items under MCB Breakers, MCCB Breakers, DB&apos;s, Cables, LED Lights, Electrical Accessories, Switch Gear, or VSD Drives to publish them live to your store.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleJumpToAddItem(
                          selectedCategory === 'all' ? 'mcb-breakers' : selectedCategory
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700"
                    >
                      <Plus className="w-4 h-4" />
                      Add Your Own Electrical Item
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                    <p className="text-base font-semibold text-slate-900">
                      No matching electrical items for these filters
                    </p>
                    <p className="text-sm text-slate-500 mt-1 mb-4">
                      Try expanding beyond your immediate delivery radius or clearing the active search query.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                        setDeliverableOnly(false);
                        setInStockOnly(false);
                      }}
                      className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                    >
                      Reset All Filters
                    </button>
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredItems.map((item) => {
                    const isAdded = recentlyAddedId === item.id;
                    const cartEntry = cart.find((c) => c.item.id === item.id);
                    return (
                      <article
                        key={item.id}
                        className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div>
                          <ProductVisual category={item.category} name={item.name} />

                          <div className="p-5">
                            {/* Zero-Pill Metadata */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                              <span className="font-medium text-slate-700">{item.brand}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{item.sku}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.unit}</span>
                            </div>

                            <h3 className="mt-2 text-base font-semibold text-slate-900 leading-snug">
                              {item.name}
                            </h3>
                            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-2">
                              {item.specs}
                            </p>

                            <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-1.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Live Stock</span>
                                <span
                                  className={`font-mono tabular-nums font-semibold ${
                                    item.stockQty === 0
                                      ? 'text-red-700'
                                      : item.stockQty <= 8
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {item.stockQty === 0
                                    ? 'Out of stock'
                                    : item.stockQty <= 8
                                    ? `Low stock: ${item.stockQty} left`
                                    : `${item.stockQty} in stock`}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-700 font-medium truncate">
                                  {item.supplierName}
                                </span>
                                <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                                  {item.distanceKm.toFixed(1)} km
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <Truck className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {item.withinDeliveryZone
                                      ? `Delivers (${item.suburb})`
                                      : 'Outside zone · Pickup'}
                                  </span>
                                </span>
                                <span className="font-mono tabular-nums text-slate-600">
                                  {item.effectiveDeliveryFeeZAR === 0
                                    ? 'Free delivery'
                                    : `+${formatZAR(item.effectiveDeliveryFeeZAR)}`}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                          <div>
                            <div className="font-mono tabular-nums text-lg font-bold text-slate-900">
                              {formatZAR(item.priceZAR)}
                            </div>
                            <div className="text-xs text-slate-500">Incl. VAT · per {item.unit}</div>
                          </div>

                          {item.stockQty <= 0 ? (
                            <button
                              type="button"
                              disabled
                              className="px-4 py-2 text-xs font-semibold rounded-md bg-slate-200 text-slate-500 cursor-not-allowed whitespace-nowrap shrink-0"
                            >
                              Out of Stock
                            </button>
                          ) : cartEntry ? (
                            <div className="flex items-center gap-1.5">
                              <div className="inline-flex items-center border border-slate-300 bg-white rounded-md">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateCartQty(item.id, cartEntry.quantity - 1)
                                  }
                                  aria-label={`Decrease quantity for ${item.name}`}
                                  className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-l-md"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-2 text-xs font-mono tabular-nums font-semibold text-slate-900">
                                  {cartEntry.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateCartQty(item.id, cartEntry.quantity + 1)
                                  }
                                  disabled={cartEntry.quantity >= item.stockQty}
                                  aria-label={`Increase quantity for ${item.name}`}
                                  className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 rounded-r-md"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setDrawerInitialTab('bag');
                                  setDrawerOpen(true);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 whitespace-nowrap"
                              >
                                View Cart
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddToCart(item)}
                              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                isAdded
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-slate-900 text-white hover:bg-slate-800'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingCart className="w-3.5 h-3.5" />
                                  <span>Add to Cart</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Customer Reviews & Supplier Ratings */}
          <ReviewsSection
            reviews={activeReviews}
            suppliers={activeSuppliers}
            orders={mergedOrders}
            user={user}
            onSignIn={handleSignIn}
            hasCloudData={hasCloudSuppliers}
          />

          {/* Live Supplier Portal & Order Dispatch */}
          <SupplierPortal
            user={user}
            onSignIn={handleSignIn}
            suppliers={activeSuppliers}
            items={activeInventory}
            orders={mergedOrders}
            preselectedCategory={quickAddCategory}
            addItemSignal={quickAddSignal}
          />

          {/* About Us */}
          <AboutSection suppliers={activeSuppliers} items={activeInventory} />

          {/* Contact Us & Branch Manager */}
          <ContactSection />
        </main>

        <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 pt-12 pb-8">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
              <div>
                <div className="font-display text-lg font-bold tracking-tight text-white">
                  NasaElectricalSA.com
                </div>
                <p className="mt-2.5 text-xs text-slate-400 leading-relaxed">
                  Official South African online electrical store and wholesale supplier network. Real-time branch stock, SABS &amp; SANS 10142-1 compliant products, and local delivery across Gauteng, KZN, Western Cape, Eastern Cape, and Free State.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
                  Store &amp; Tools
                </h3>
                <ul className="space-y-2 text-xs">
                  <li>
                    <a href="#stocked-items" className="hover:text-white transition-colors">
                      Electrical Items We Stock
                    </a>
                  </li>
                  <li>
                    <a href="#find-items" className="hover:text-white transition-colors">
                      Live Stock Catalog
                    </a>
                  </li>
                  <li>
                    <a href="#reviews" className="hover:text-white transition-colors">
                      Verified Customer Reviews
                    </a>
                  </li>
                  <li>
                    <a href="#supplier-portal" className="hover:text-white transition-colors">
                      Wholesale Supplier Portal
                    </a>
                  </li>
                  <li>
                    <a href="#contact" className="hover:text-white transition-colors">
                      Contact Us (Branch Manager)
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
                  Policies &amp; Compliance
                </h3>
                <ul className="space-y-2 text-xs">
                  <li>
                    <a href="#about-us" className="hover:text-white transition-colors">
                      About NasaElectricalSA.com
                    </a>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyTopic('delivery')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Delivery &amp; Counter Collection
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyTopic('returns')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Returns &amp; SABS Warranty
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyTopic('privacy')}
                      className="hover:text-white transition-colors text-left"
                    >
                      POPIA Privacy Notice
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setPolicyTopic('terms')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Terms of Trade (ZAR)
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
                  South Africa Trade Desk
                </h3>
                <div className="space-y-2 text-xs text-slate-400">
                  <p className="text-white font-medium">Branch Manager: Bradley</p>
                  <p className="font-mono tabular-nums">
                    Direct:{' '}
                    <a href="tel:+27765788123" className="text-amber-400 hover:text-amber-300 underline">
                      0765788123
                    </a>
                  </p>
                  <p>Orders &amp; Quotes: orders@nasaelectricalsa.com</p>
                  <p>Hours: Mon–Fri 07:00–17:00 · Sat 07:30–13:00 SAST</p>
                  <p>Payments: Visa, Mastercard, Instant EFT, Trade EFT</p>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerInitialTab('orders');
                      setDrawerOpen(true);
                    }}
                    className="mt-1 inline-block text-amber-400 hover:text-amber-300 font-medium"
                  >
                    Track Orders &amp; Payment Receipts →
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
              <span>
                © {new Date().getFullYear()} NasaElectricalSA.com · All prices in South African Rand (ZAR) Incl. 15% VAT
              </span>
              <span>SABS &amp; SANS 10142-1 Supply Network</span>
            </div>
          </div>
        </footer>

        <PolicyModal topic={policyTopic} onClose={() => setPolicyTopic(null)} />

        <OrderDrawer
          open={drawerOpen}
          initialTab={drawerInitialTab}
          onClose={() => setDrawerOpen(false)}
          cart={cart}
          orders={customerOrders}
          onUpdateQty={(itemId, nextQty) =>
            setCart((prev) =>
              prev.map((c) => (c.item.id === itemId ? { ...c, quantity: nextQty } : c))
            )
          }
          onRemoveItem={(itemId) =>
            setCart((prev) => prev.filter((c) => c.item.id !== itemId))
          }
          onClearCart={() => setCart([])}
          customerLocation={customerLocation}
          user={user}
          onSignIn={handleSignIn}
          hasCloudData={hasCloudSuppliers}
        />
      </div>
  );
}
