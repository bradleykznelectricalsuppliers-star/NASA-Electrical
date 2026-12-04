import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Check, PlusCircle, Store, Trash2, Truck } from 'lucide-react';
import { db } from '../firebase';
import { formatZAR, MAIN_SUPPLIER } from '../data/saCatalog';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  CATEGORY_LABELS,
  ElectricalCategory,
  InventoryItemRecord,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  SupplierRecord,
  VALIDATION_LIMITS,
} from '../types/electrical';

const ADMIN_EMAIL = 'bradley.kznelectricalsuppliers@gmail.com';

interface SupplierPortalProps {
  user: User | null;
  onSignIn: () => Promise<void>;
  suppliers: SupplierRecord[];
  items: InventoryItemRecord[];
  orders: OrderRecord[];
  preselectedCategory?: ElectricalCategory | null;
  addItemSignal?: number;
}

export const SupplierPortal: React.FC<SupplierPortalProps> = ({
  user,
  onSignIn,
  suppliers,
  items,
  orders,
  preselectedCategory,
  addItemSignal,
}) => {
  const [activeTab, setActiveTab] = useState<'add-item' | 'stock' | 'orders'>('add-item');
  const [submitting, setSubmitting] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

  const [itemSku, setItemSku] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemBrand, setItemBrand] = useState('');
  const [itemCategory, setItemCategory] = useState<ElectricalCategory>('cables-wiring');
  const [itemSpecs, setItemSpecs] = useState('');
  const [itemUnit, setItemUnit] = useState('Each');
  const [itemPrice, setItemPrice] = useState('');

  const mainSupplier = suppliers.find((s) => s.id === MAIN_SUPPLIER.id) ?? MAIN_SUPPLIER;

  const myItems = items.filter(
    (i) => user && i.source === 'firestore' && (isAdmin || i.ownerUid === user.uid)
  );

  useEffect(() => {
    if (addItemSignal && addItemSignal > 0) {
      setActiveTab('add-item');
      if (preselectedCategory) {
        setItemCategory(preselectedCategory);
      }
      setErrorMessage(null);
      setStatusMessage(null);
    }
  }, [addItemSignal, preselectedCategory]);

  const handleDeleteItem = async (item: InventoryItemRecord) => {
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deleteDoc(doc(db, 'inventory', item.id));
      setStatusMessage(`Removed "${item.name}" from your catalog.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete item.');
      handleFirestoreError(err, OperationType.DELETE, `inventory/${item.id}`);
    }
  };

  const handleClearAllItems = async () => {
    if (!user || myItems.length === 0) return;
    setSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const chunkSize = 400;
      for (let i = 0; i < myItems.length; i += chunkSize) {
        const batch = writeBatch(db);
        const slice = myItems.slice(i, i + chunkSize);
        for (const item of slice) {
          batch.delete(doc(db, 'inventory', item.id));
        }
        await batch.commit();
      }
      setConfirmClearAll(false);
      setStatusMessage('Removed all custom catalog items from your store.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to clear catalog items.');
      handleFirestoreError(err, OperationType.DELETE, 'inventory');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const cleanSku = itemSku.trim().slice(0, VALIDATION_LIMITS.SKU_MAX);
    const cleanName = itemName.trim().slice(0, VALIDATION_LIMITS.ITEM_NAME_MAX);
    const cleanBrand = itemBrand.trim().slice(0, VALIDATION_LIMITS.BRAND_MAX);
    const cleanSpecs = (itemSpecs.trim() || 'SABS Certified Electrical Supply').slice(
      0,
      VALIDATION_LIMITS.SPECS_MAX
    );
    const cleanUnit = (itemUnit.trim() || 'Each').slice(0, VALIDATION_LIMITS.UNIT_MAX);
    const price = Number(itemPrice);

    if (cleanSku.length < 2 || cleanName.length < 2 || cleanBrand.length < 1 || isNaN(price) || price < 1) {
      setErrorMessage('Please complete SKU (min 2 chars), item name, brand, and a valid ZAR price.');
      return;
    }

    setSubmitting(true);
    const newRef = doc(collection(db, 'inventory'));
    try {
      const batch = writeBatch(db);

      if (mainSupplier.source !== 'firestore') {
        batch.set(doc(db, 'suppliers', MAIN_SUPPLIER.id), {
          ownerUid: user.uid,
          name: MAIN_SUPPLIER.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
          branchCode: MAIN_SUPPLIER.branchCode.slice(0, VALIDATION_LIMITS.BRANCH_CODE_MAX),
          city: MAIN_SUPPLIER.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
          suburb: MAIN_SUPPLIER.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
          province: MAIN_SUPPLIER.province.slice(0, VALIDATION_LIMITS.PROVINCE_MAX),
          streetAddress: MAIN_SUPPLIER.streetAddress.slice(0, VALIDATION_LIMITS.STREET_ADDRESS_MAX),
          lat: MAIN_SUPPLIER.lat,
          lng: MAIN_SUPPLIER.lng,
          deliveryRadiusKm: MAIN_SUPPLIER.deliveryRadiusKm,
          deliveryFeeZAR: MAIN_SUPPLIER.deliveryFeeZAR,
          freeDeliveryThresholdZAR: MAIN_SUPPLIER.freeDeliveryThresholdZAR,
          sameDayDelivery: MAIN_SUPPLIER.sameDayDelivery,
          sabsCertified: MAIN_SUPPLIER.sabsCertified,
          rating: MAIN_SUPPLIER.rating,
          hours: MAIN_SUPPLIER.hours.slice(0, VALIDATION_LIMITS.HOURS_MAX),
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(newRef, {
        supplierId: MAIN_SUPPLIER.id,
        ownerUid: user.uid,
        supplierName: MAIN_SUPPLIER.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        sku: cleanSku,
        name: cleanName,
        brand: cleanBrand,
        category: itemCategory,
        specs: cleanSpecs,
        unit: cleanUnit,
        priceZAR: Math.min(2000000, Math.max(1, price)),
        stockQty: 999,
        city: MAIN_SUPPLIER.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
        suburb: MAIN_SUPPLIER.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
        province: MAIN_SUPPLIER.province.slice(0, VALIDATION_LIMITS.PROVINCE_MAX),
        lat: MAIN_SUPPLIER.lat,
        lng: MAIN_SUPPLIER.lng,
        deliveryRadiusKm: MAIN_SUPPLIER.deliveryRadiusKm,
        deliveryFeeZAR: MAIN_SUPPLIER.deliveryFeeZAR,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setItemSku('');
      setItemName('');
      setItemBrand('');
      setItemSpecs('');
      setItemPrice('');
      setStatusMessage(`Added "${cleanName}" (${CATEGORY_LABELS[itemCategory]}) to NASA Electrical (Durban).`);
      setActiveTab('stock');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to publish item.');
      handleFirestoreError(err, OperationType.CREATE, `inventory/${newRef.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderStatus = async (
    order: OrderRecord,
    nextStatus: OrderStatus,
    nextPaymentStatus?: PaymentStatus
  ) => {
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextPaymentStatus) {
        payload.paymentStatus = nextPaymentStatus;
      }
      await updateDoc(doc(db, 'orders', order.id), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  return (
    <section id="supplier-portal" className="py-12 border-t border-blue-100 bg-blue-50/40">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-blue-700 mb-1.5">
              NASA Electrical · Durban Store Management
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-blue-950 tracking-tight">
              Add Catalog Items &amp; Manage Customer Orders
            </h2>
          </div>
        </div>

        {!user ? (
          <div className="bg-white border border-blue-200 rounded-lg p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <h3 className="text-lg font-semibold text-blue-950">
                Sign in to add electrical items to NASA Electrical (Durban)
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Sign in to add your own cable products to NASA Electrical (Durban) and manage customer orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-5 py-2.5 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="bg-white border border-blue-200 rounded-lg overflow-hidden">
            <div className="border-b border-blue-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-blue-50/70">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-blue-100/80 rounded-md">
                <button
                  type="button"
                  onClick={() => setActiveTab('add-item')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'add-item' ? 'bg-white text-blue-950 shadow-sm' : 'text-blue-900/70 hover:text-blue-950'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Add Your Own Item
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('stock')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'stock' ? 'bg-white text-blue-950 shadow-sm' : 'text-blue-900/70 hover:text-blue-950'
                  }`}
                >
                  My Catalog ({myItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'orders' ? 'bg-white text-blue-950 shadow-sm' : 'text-blue-900/70 hover:text-blue-950'
                  }`}
                >
                  Orders &amp; Dispatch ({orders.length})
                </button>
              </div>

              <span className="text-xs text-slate-600">
                NASA Electrical (Durban) · {user.displayName || user.email}
              </span>
            </div>

            {(statusMessage || errorMessage) && (
              <div className={`px-4 py-2.5 text-xs border-b border-blue-200 ${errorMessage ? 'bg-red-50 text-red-800' : 'bg-blue-50 text-blue-900'}`}>
                {errorMessage || statusMessage}
              </div>
            )}

            <div className="p-6">
              {activeTab === 'stock' && (
                <div>
                  {myItems.length === 0 ? (
                    <div className="text-center py-8">
                      <Store className="w-8 h-8 text-blue-400 mx-auto mb-2" />
                      <p className="text-sm font-medium text-blue-950">
                        No custom catalog items added yet
                      </p>
                      <p className="text-xs text-slate-500 mt-1 mb-4">
                        Add your own cable products to publish them directly into the NASA Electrical (Durban) Cables category.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('add-item')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        Add Your Own Item
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-blue-100">
                        <button
                          type="button"
                          onClick={() => setActiveTab('add-item')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Add Another Item
                        </button>

                        {!confirmClearAll ? (
                          <button
                            type="button"
                            onClick={() => setConfirmClearAll(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 bg-red-50/70 rounded-md hover:bg-red-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove All Items ({myItems.length})
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleClearAllItems()}
                              className="px-3 py-1.5 text-xs font-semibold bg-red-700 text-white rounded-md hover:bg-red-800 disabled:opacity-60"
                            >
                              {submitting ? 'Removing...' : `Confirm Remove All (${myItems.length})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearAll(false)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-blue-200 text-xs font-medium text-blue-900/70">
                              <th className="py-2.5 pr-4">Item &amp; SKU</th>
                              <th className="py-2.5 px-4">Category</th>
                              <th className="py-2.5 px-4">Unit</th>
                              <th className="py-2.5 px-4 text-right">Price (ZAR Excl. VAT)</th>
                              <th className="py-2.5 pl-4 text-right">Remove</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm">
                            {myItems.map((item) => (
                              <tr key={item.id}>
                                <td className="py-3 pr-4">
                                  <div className="font-medium text-slate-900">{item.name}</div>
                                  <div className="text-xs text-slate-500 font-mono">
                                    {item.sku} · {item.brand}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-700">
                                  {CATEGORY_LABELS[item.category] ?? item.category}
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600">
                                  {item.unit}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                                  {formatZAR(item.priceZAR)}
                                </td>
                                <td className="py-3 pl-4">
                                  <div className="flex items-center justify-end">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteItem(item)}
                                      aria-label={`Delete ${item.name}`}
                                      className="p-1.5 border border-red-200 text-red-700 rounded hover:bg-red-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'add-item' && (
                <form onSubmit={handleCreateItem} className="max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 p-3 rounded-md bg-blue-50/70 border border-blue-200 text-xs text-blue-950">
                    Main Supplier: <span className="font-semibold">NASA Electrical — Durban, KwaZulu-Natal</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">SKU Code</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={VALIDATION_LIMITS.SKU_MAX}
                      value={itemSku}
                      onChange={(e) => setItemSku(e.target.value)}
                      placeholder="e.g. CBI-32A-SP"
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Brand</label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.BRAND_MAX}
                      value={itemBrand}
                      onChange={(e) => setItemBrand(e.target.value)}
                      placeholder="e.g. NASA Cables With SABS Approval, CBI-electric"
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Item Name</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={VALIDATION_LIMITS.ITEM_NAME_MAX}
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. CBI 32A Single Pole Curve C Breaker"
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                    <input
                      type="text"
                      readOnly
                      value={CATEGORY_LABELS[itemCategory]}
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md bg-blue-50/50 text-blue-950 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Selling Unit</label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.UNIT_MAX}
                      value={itemUnit}
                      onChange={(e) => setItemUnit(e.target.value)}
                      placeholder="e.g. Each, 100m Roll"
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Unit Price (ZAR Excl. 15% VAT)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={2000000}
                      step="0.01"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="e.g. 285.00"
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Technical Specs &amp; SABS Standard
                    </label>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.SPECS_MAX}
                      value={itemSpecs}
                      onChange={(e) => setItemSpecs(e.target.value)}
                      placeholder="e.g. SANS 60898 · 6kA · DIN Rail Mount"
                      className="w-full px-3 py-2 text-sm border border-blue-200 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                    >
                      {submitting ? 'Publishing Item...' : 'Publish Item to Store'}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'orders' && (
                <div>
                  {orders.length === 0 ? (
                    <div className="text-center py-8">
                      <Truck className="w-8 h-8 text-blue-400 mx-auto mb-2" />
                      <p className="text-sm font-medium text-blue-950">No orders yet</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Customer orders placed with NASA Electrical (Durban) appear here with dispatch status.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {orders.map((order) => {
                        const isSupplierOwner = user.uid === order.supplierOwnerUid || isAdmin;
                        const isTerminal = order.status === 'delivered' || order.status === 'cancelled';
                        return (
                          <div key={order.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                              <div className="text-sm font-semibold text-slate-900">
                                {order.quantity} × {order.itemName}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                NASA Electrical (Durban) · {order.fulfillmentType === 'delivery' ? `Deliver to ${order.deliveryAddress}` : 'Durban Counter Collection'}
                              </div>
                              <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                                Total (Incl. VAT): {formatZAR(order.totalZAR)} · Status: <span className="font-semibold text-slate-900 capitalize">{order.status}</span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 font-mono">
                                Payment:{' '}
                                <span className="text-slate-800">
                                  {order.paymentMethod === 'card'
                                    ? 'Online Card'
                                    : order.paymentMethod === 'instant_eft'
                                    ? 'Instant EFT'
                                    : 'Trade EFT'}
                                </span>
                                {' · '}
                                <span
                                  className={
                                    order.paymentStatus === 'paid'
                                      ? 'text-emerald-700 font-semibold'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {order.paymentStatus === 'paid'
                                    ? 'Paid'
                                    : order.paymentStatus === 'pending_eft'
                                    ? 'Pending EFT'
                                    : 'Refunded'}
                                </span>
                                {order.paymentReference ? ` · Ref ${order.paymentReference}` : ''}
                              </div>
                            </div>

                            {!isTerminal && isSupplierOwner && (
                              <div className="flex flex-wrap gap-2">
                                {order.paymentStatus === 'pending_eft' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleOrderStatus(
                                        order,
                                        order.status === 'pending' ? 'confirmed' : order.status,
                                        'paid'
                                      )
                                    }
                                    className="px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800"
                                  >
                                    Confirm EFT Paid
                                  </button>
                                )}
                                {order.status === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleOrderStatus(order, 'confirmed')}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-blue-900 text-white rounded hover:bg-blue-800"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Confirm
                                  </button>
                                )}
                                {(order.status === 'pending' || order.status === 'confirmed') && (
                                  <button
                                    type="button"
                                    onClick={() => void handleOrderStatus(order, 'dispatched')}
                                    className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                                  >
                                    Dispatch Driver
                                  </button>
                                )}
                                {order.status === 'dispatched' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleOrderStatus(order, 'delivered')}
                                    className="px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800"
                                  >
                                    Mark Delivered
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
