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
  MapPin,
  Menu,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { OrderDrawer } from './components/OrderDrawer';
import { PolicyModal, PolicyTopic } from './components/PolicyModal';
import { ReviewsSection } from './components/ReviewsSection';
import { StockedCategoriesSection } from './components/StockedCategoriesSection';
import { SupplierPortal } from './components/SupplierPortal';
import {
  BASELINE_INVENTORY,
  BASELINE_REVIEWS,
  formatZAR,
  haversineKm,
  MAIN_SUPPLIER,
  SA_CITY_PRESETS,
} from './data/saCatalog';
import { auth, db, googleProvider } from './firebase';
import { handleFirestoreError, OperationType } from './lib/firestoreError';
import {
  CartEntry,
  CustomerLocation,
  ElectricalCategory,
  EnrichedInventoryItem,
  InventoryItemRecord,
  OrderRecord,
  ReviewRecord,
  SupplierRecord,
} from './types/electrical';

const QUICK_SEARCH_TERMS = [
  'House Wire',
  'Surfix',
  '1mm',
  '2.5mm',
  '6mm',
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

  // Search & Category State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ElectricalCategory>('all');
  const [quickAddCategory, setQuickAddCategory] = useState<ElectricalCategory | null>(null);
  const [quickAddSignal, setQuickAddSignal] = useState(0);

  // Page Navigation (About Us is the first page)
  type PageId = 'about' | 'cables' | 'reviews' | 'portal' | 'contact';
  const [activePage, setActivePage] = useState<PageId>('about');

  // Online Shopping Cart (persisted in localStorage), Official Policies & Mobile Nav
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerInitialTab, setDrawerInitialTab] = useState<'bag' | 'orders'>('bag');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [policyTopic, setPolicyTopic] = useState<PolicyTopic | null>(null);

  const navigateTo = useCallback((page: PageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);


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

  const hasCloudSuppliers = cloudSuppliers.some((s) => s.id === MAIN_SUPPLIER.id);
  const mainSupplier = useMemo<SupplierRecord>(() => {
    const cloudMain = cloudSuppliers.find((s) => s.id === MAIN_SUPPLIER.id);
    return cloudMain ?? MAIN_SUPPLIER;
  }, [cloudSuppliers]);
  const activeSuppliers = useMemo(() => [mainSupplier], [mainSupplier]);
  const activeInventory = useMemo(() => {
    const cloudIds = new Set(cloudInventory.map((i) => i.id));
    return [
      ...cloudInventory,
      ...BASELINE_INVENTORY.filter((b) => !cloudIds.has(b.id)),
    ].filter((item) => item.category === 'cables-wiring');
  }, [cloudInventory]);

  const handleJumpToAddItem = useCallback((category: ElectricalCategory) => {
    setQuickAddCategory(category);
    setQuickAddSignal((n) => n + 1);
    setActivePage('portal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    return activeInventory.map((item) => {
      const lat = mainSupplier.lat;
      const lng = mainSupplier.lng;
      const radius = mainSupplier.deliveryRadiusKm;
      const baseFee = mainSupplier.deliveryFeeZAR;
      const freeThreshold = mainSupplier.freeDeliveryThresholdZAR;
      const distanceKm = haversineKm(customerLocation.lat, customerLocation.lng, lat, lng);
      const withinDeliveryZone = distanceKm <= radius;
      const effectiveDeliveryFeeZAR = item.priceZAR >= freeThreshold ? 0 : baseFee;

      return {
        ...item,
        supplierId: MAIN_SUPPLIER.id,
        supplierName: MAIN_SUPPLIER.name,
        supplier: mainSupplier,
        distanceKm,
        withinDeliveryZone,
        effectiveDeliveryFeeZAR,
        landedPriceZAR: item.priceZAR + effectiveDeliveryFeeZAR,
      };
    });
  }, [activeInventory, mainSupplier, customerLocation]);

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
      <div className="min-h-screen flex flex-col bg-white text-slate-900">

        {/* Top Bar Contract: Royal Blue & White */}
        <header className="bg-blue-900 text-white border-b border-blue-800 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => navigateTo('about')}
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 text-left"
            >
              NasaElectricalSA.com
            </button>

            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-blue-100">
              <button
                type="button"
                onClick={() => navigateTo('about')}
                className={`transition-colors whitespace-nowrap shrink-0 underline-offset-8 ${
                  activePage === 'about'
                    ? 'text-white font-semibold underline decoration-2'
                    : 'hover:text-white hover:underline underline-offset-4'
                }`}
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => navigateTo('cables')}
                className={`transition-colors whitespace-nowrap shrink-0 underline-offset-8 ${
                  activePage === 'cables'
                    ? 'text-white font-semibold underline decoration-2'
                    : 'hover:text-white hover:underline underline-offset-4'
                }`}
              >
                Cables
              </button>
              <button
                type="button"
                onClick={() => navigateTo('reviews')}
                className={`transition-colors whitespace-nowrap shrink-0 underline-offset-8 ${
                  activePage === 'reviews'
                    ? 'text-white font-semibold underline decoration-2'
                    : 'hover:text-white hover:underline underline-offset-4'
                }`}
              >
                Reviews
              </button>
              <button
                type="button"
                onClick={() => navigateTo('portal')}
                className={`transition-colors whitespace-nowrap shrink-0 underline-offset-8 ${
                  activePage === 'portal'
                    ? 'text-white font-semibold underline decoration-2'
                    : 'hover:text-white hover:underline underline-offset-4'
                }`}
              >
                Catalog &amp; Orders
              </button>
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className={`transition-colors whitespace-nowrap shrink-0 underline-offset-8 ${
                  activePage === 'contact'
                    ? 'text-white font-semibold underline decoration-2'
                    : 'hover:text-white hover:underline underline-offset-4'
                }`}
              >
                Contact Us
              </button>
            </nav>

            <div className="shrink-0 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerInitialTab('bag');
                  setDrawerOpen(true);
                }}
                aria-label={`Open shopping cart with ${totalBagCount} items`}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-white text-blue-900 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0"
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
                  className="px-4 py-2 text-xs font-medium text-blue-100 bg-blue-800 hover:bg-blue-700 border border-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-600 border border-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="lg:hidden p-2 text-white hover:bg-blue-800 rounded-md border border-blue-700"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-blue-800 bg-blue-950 px-6 py-3 flex flex-col gap-2.5 text-sm font-medium text-blue-100">
              <button
                type="button"
                onClick={() => navigateTo('about')}
                className={`py-1 text-left hover:text-white ${activePage === 'about' ? 'text-white font-semibold' : ''}`}
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => navigateTo('cables')}
                className={`py-1 text-left hover:text-white ${activePage === 'cables' ? 'text-white font-semibold' : ''}`}
              >
                Cables
              </button>
              <button
                type="button"
                onClick={() => navigateTo('reviews')}
                className={`py-1 text-left hover:text-white ${activePage === 'reviews' ? 'text-white font-semibold' : ''}`}
              >
                Reviews
              </button>
              <button
                type="button"
                onClick={() => navigateTo('portal')}
                className={`py-1 text-left hover:text-white ${activePage === 'portal' ? 'text-white font-semibold' : ''}`}
              >
                Catalog &amp; Orders
              </button>
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className={`py-1 text-left hover:text-white ${activePage === 'contact' ? 'text-white font-semibold' : ''}`}
              >
                Contact Us
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDrawerInitialTab('bag');
                  setDrawerOpen(true);
                }}
                className="py-1 text-left text-sky-300 font-semibold"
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
                className="py-1 text-left text-blue-100 font-medium"
              >
                My Orders ({customerOrders.length})
              </button>
            </div>
          )}
        </header>

        <main className="flex-1">
          {activePage === 'about' && (
            <AboutSection
              suppliers={activeSuppliers}
              items={activeInventory}
              onBrowseCables={() => navigateTo('cables')}
              onContact={() => navigateTo('contact')}
            />
          )}

          {activePage === 'cables' && (
            <>
              {/* Cables Page Header + Delivery Location & Search */}
              <section className="bg-white border-b border-blue-100">
                <div className="max-w-7xl mx-auto px-6 py-10">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
                    <div>
                      <p className="text-xs font-semibold text-blue-700 mb-2">
                        NASA Electrical · Durban, KwaZulu-Natal · SABS &amp; SANS 10142-1 Approved
                      </p>
                      <h1
                        className="font-display font-bold text-blue-950 tracking-tight leading-[1.08] text-balance max-w-2xl"
                        style={{ fontSize: 'clamp(2rem, 3.2vw, 2.85rem)' }}
                      >
                        SABS-approved electrical cables from NASA Electrical in Durban.
                      </h1>
                      <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                        Shop 100m House Wire and Surfix cable rolls from NASA Cables With SABS Approval—supplied directly by NASA Electrical in Durban with ZAR pricing Excl. 15% VAT (15% VAT added at checkout).
                      </p>
                    </div>
                  </div>

                  <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-blue-200">
                      <div className="flex items-center gap-2 text-xs font-medium text-blue-950">
                        <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Delivering to:</span>
                        <select
                          aria-label="Select South African delivery location"
                          value={customerLocation.label}
                          onChange={(e) => {
                            const found = SA_CITY_PRESETS.find((p) => p.label === e.target.value);
                            if (found) setCustomerLocation(found);
                          }}
                          className="bg-white border border-blue-200 rounded px-2.5 py-1 text-xs font-semibold text-blue-950 focus:outline-none focus:ring-2 focus:ring-blue-600"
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

                      <span className="text-xs text-blue-800/80 whitespace-nowrap">
                        Main Supplier: NASA Electrical (Durban)
                      </span>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setSelectedCategory('all');
                        document
                          .getElementById('stocked-items')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="flex flex-col sm:flex-row gap-2.5"
                    >
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-blue-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search 1mm, 1.5mm, 2.5mm, 4mm, 6mm House Wire or Surfix..."
                          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-blue-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        Search Cables
                      </button>
                    </form>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-600">Popular:</span>
                      {QUICK_SEARCH_TERMS.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            setSelectedCategory('all');
                            setSearchQuery(term);
                            document
                              .getElementById('stocked-items')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="text-xs text-blue-900 hover:text-blue-700 bg-white border border-blue-200 hover:border-blue-400 hover:bg-blue-50 rounded px-2.5 py-1 transition-colors"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <StockedCategoriesSection
                items={enrichedItems}
                activeCategory={selectedCategory}
                searchQuery={searchQuery}
                onClearSearch={() => setSearchQuery('')}
                onSelectCategory={(cat) => {
                  setSearchQuery('');
                  setSelectedCategory(cat);
                }}
                onAddItemInCategory={handleJumpToAddItem}
                cart={cart}
                onAddToCart={handleAddToCart}
                onUpdateCartQty={handleUpdateCartQty}
                onOpenCart={() => {
                  setDrawerInitialTab('bag');
                  setDrawerOpen(true);
                }}
              />
            </>
          )}

          {activePage === 'reviews' && (
            <ReviewsSection
              reviews={activeReviews}
              suppliers={activeSuppliers}
              orders={mergedOrders}
              user={user}
              onSignIn={handleSignIn}
              hasCloudData={hasCloudSuppliers}
            />
          )}

          {activePage === 'portal' && (
            <SupplierPortal
              user={user}
              onSignIn={handleSignIn}
              suppliers={activeSuppliers}
              items={activeInventory}
              orders={mergedOrders}
              preselectedCategory={quickAddCategory}
              addItemSignal={quickAddSignal}
            />
          )}

          {activePage === 'contact' && <ContactSection />}
        </main>

        <footer className="bg-blue-950 text-blue-100 border-t border-blue-900 pt-12 pb-8">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-blue-900">
              <div>
                <div className="font-display text-lg font-bold tracking-tight text-white">
                  NasaElectricalSA.com
                </div>
                <p className="mt-2.5 text-xs text-blue-200/80 leading-relaxed">
                  Official South African online electrical store by NASA Electrical in Durban, KwaZulu-Natal. SABS &amp; SANS 10142-1 compliant products, transparent ZAR pricing Excl. 15% VAT, and Durban delivery.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
                  Store &amp; Tools
                </h3>
                <ul className="space-y-2 text-xs text-blue-200/90">
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateTo('cables')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Cables (100m Rolls)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateTo('reviews')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Verified Customer Reviews
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateTo('portal')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Catalog &amp; Order Manager
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateTo('contact')}
                      className="hover:text-white transition-colors text-left"
                    >
                      Contact Us (Branch Manager)
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
                  Policies &amp; Compliance
                </h3>
                <ul className="space-y-2 text-xs text-blue-200/90">
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateTo('about')}
                      className="hover:text-white transition-colors text-left"
                    >
                      About NasaElectricalSA.com
                    </button>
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
                  NASA Electrical · Durban
                </h3>
                <div className="space-y-2 text-xs text-blue-200/80">
                  <p className="text-white font-medium">Main Supplier: NASA Electrical (Durban)</p>
                  <p className="text-white font-medium">Branch Manager: Bradley</p>
                  <p className="font-mono tabular-nums">
                    Direct:{' '}
                    <a href="tel:+27765788123" className="text-sky-300 hover:text-white underline">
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
                    className="mt-1 inline-block text-sky-300 hover:text-white font-medium"
                  >
                    Track Orders &amp; Payment Receipts →
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-blue-200/75">
              <span>
                © {new Date().getFullYear()} NasaElectricalSA.com · All listed prices in South African Rand (ZAR) Excl. 15% VAT (added at cart checkout)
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
          onBrowseCables={() => navigateTo('cables')}
        />
      </div>
  );
}
