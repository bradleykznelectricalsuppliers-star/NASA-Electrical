import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Check, Minus, Plus, PlusCircle, Store, Trash2, Truck } from 'lucide-react';
import { db } from '../firebase';
import { BASELINE_SUPPLIERS, formatZAR, SA_CITY_PRESETS } from '../data/saCatalog';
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
  const [activeTab, setActiveTab] = useState<'add-item' | 'stock' | 'add-branch' | 'orders'>('add-item');
  const [submitting, setSubmitting] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

  // Add Branch Form State
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchPresetIdx, setBranchPresetIdx] = useState(0);
  const [branchAddress, setBranchAddress] = useState('');
  const [branchRadius, setBranchRadius] = useState('40');
  const [branchFee, setBranchFee] = useState('120');
  const [branchFreeThreshold, setBranchFreeThreshold] = useState('2500');

  // Add Item Form State
  const cloudOwnedSuppliers = suppliers.filter(
    (s) => user && s.source === 'firestore' && (isAdmin || s.ownerUid === user.uid)
  );
  const branchChoices = cloudOwnedSuppliers.length > 0 ? cloudOwnedSuppliers : BASELINE_SUPPLIERS;

  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [itemSku, setItemSku] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemBrand, setItemBrand] = useState('');
  const [itemCategory, setItemCategory] = useState<ElectricalCategory>('mcb-breakers');
  const [itemSpecs, setItemSpecs] = useState('');
  const [itemUnit, setItemUnit] = useState('Each');
  const [itemPrice, setItemPrice] = useState('');
  const [itemStock, setItemStock] = useState('25');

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

  const handleAdjustStock = async (item: InventoryItemRecord, delta: number) => {
    if (!user) return;
    const nextQty = Math.max(0, Math.min(100000, Math.round(item.stockQty + delta)));
    try {
      await updateDoc(doc(db, 'inventory', item.id), {
        stockQty: nextQty,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `inventory/${item.id}`);
    }
  };

  const handleDeleteItem = async (item: InventoryItemRecord) => {
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deleteDoc(doc(db, 'inventory', item.id));
      setStatusMessage(`Removed "${item.name}" from live inventory.`);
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
      setStatusMessage('Removed all live inventory items from your store.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to clear inventory.');
      handleFirestoreError(err, OperationType.DELETE, 'inventory');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const preset = SA_CITY_PRESETS[branchPresetIdx] ?? SA_CITY_PRESETS[0];
    const cleanName = branchName.trim().slice(0, VALIDATION_LIMITS.NAME_MAX);
    const cleanCode = (branchCode.trim() || `ZA-${Date.now().toString().slice(-4)}`)
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, VALIDATION_LIMITS.BRANCH_CODE_MAX);
    const cleanAddress = branchAddress.trim().slice(0, VALIDATION_LIMITS.STREET_ADDRESS_MAX);
    const radius = Math.max(1, Math.min(500, Number(branchRadius) || 40));
    const fee = Math.max(0, Math.min(25000, Number(branchFee) || 120));
    const freeAt = Math.max(0, Math.min(500000, Number(branchFreeThreshold) || 2500));

    if (cleanName.length < 2 || cleanAddress.length < 4) {
      setErrorMessage('Please enter a valid supplier branch name and South African street address.');
      return;
    }

    const newRef = doc(collection(db, 'suppliers'));
    try {
      await setDoc(newRef, {
        ownerUid: user.uid,
        name: cleanName,
        branchCode: cleanCode,
        city: preset.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
        suburb: preset.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
        province: 'South Africa',
        streetAddress: cleanAddress,
        lat: preset.lat,
        lng: preset.lng,
        deliveryRadiusKm: radius,
        deliveryFeeZAR: fee,
        freeDeliveryThresholdZAR: freeAt,
        sameDayDelivery: true,
        sabsCertified: true,
        rating: 4.8,
        hours: 'Mon–Fri 07:30–17:00 · Sat 08:00–12:30',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBranchName('');
      setBranchCode('');
      setBranchAddress('');
      setSelectedSupplierId(newRef.id);
      setStatusMessage(`Registered "${cleanName}" in ${preset.suburb}.`);
      setActiveTab('add-item');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `suppliers/${newRef.id}`);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const targetSup =
      branchChoices.find((s) => s.id === (selectedSupplierId || branchChoices[0]?.id)) ||
      branchChoices[0];
    if (!targetSup) {
      setErrorMessage('Please register a supplier branch before adding inventory items.');
      return;
    }

    const cleanSku = itemSku.trim().slice(0, VALIDATION_LIMITS.SKU_MAX);
    const cleanName = itemName.trim().slice(0, VALIDATION_LIMITS.ITEM_NAME_MAX);
    const cleanBrand = itemBrand.trim().slice(0, VALIDATION_LIMITS.BRAND_MAX);
    const cleanSpecs = (itemSpecs.trim() || 'SABS Certified Electrical Supply').slice(
      0,
      VALIDATION_LIMITS.SPECS_MAX
    );
    const cleanUnit = (itemUnit.trim() || 'Each').slice(0, VALIDATION_LIMITS.UNIT_MAX);
    const price = Number(itemPrice);
    const stock = Math.round(Number(itemStock));

    if (cleanSku.length < 2 || cleanName.length < 2 || cleanBrand.length < 1 || isNaN(price) || price < 1) {
      setErrorMessage('Please complete SKU (min 2 chars), item name, brand, and a valid ZAR price.');
      return;
    }

    setSubmitting(true);
    const newRef = doc(collection(db, 'inventory'));
    try {
      const batch = writeBatch(db);

      // Ensure the selected stocking branch exists in Firestore (atomic with item creation)
      if (targetSup.source !== 'firestore') {
        batch.set(doc(db, 'suppliers', targetSup.id), {
          ownerUid: user.uid,
          name: targetSup.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
          branchCode: targetSup.branchCode.slice(0, VALIDATION_LIMITS.BRANCH_CODE_MAX),
          city: targetSup.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
          suburb: targetSup.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
          province: targetSup.province.slice(0, VALIDATION_LIMITS.PROVINCE_MAX),
          streetAddress: targetSup.streetAddress.slice(0, VALIDATION_LIMITS.STREET_ADDRESS_MAX),
          lat: targetSup.lat,
          lng: targetSup.lng,
          deliveryRadiusKm: targetSup.deliveryRadiusKm,
          deliveryFeeZAR: targetSup.deliveryFeeZAR,
          freeDeliveryThresholdZAR: targetSup.freeDeliveryThresholdZAR,
          sameDayDelivery: targetSup.sameDayDelivery,
          sabsCertified: targetSup.sabsCertified,
          rating: targetSup.rating,
          hours: targetSup.hours.slice(0, VALIDATION_LIMITS.HOURS_MAX),
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(newRef, {
        supplierId: targetSup.id,
        ownerUid: user.uid,
        supplierName: targetSup.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
        sku: cleanSku,
        name: cleanName,
        brand: cleanBrand,
        category: itemCategory,
        specs: cleanSpecs,
        unit: cleanUnit,
        priceZAR: Math.min(2000000, Math.max(1, price)),
        stockQty: Math.min(100000, Math.max(0, isNaN(stock) ? 0 : stock)),
        city: targetSup.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
        suburb: targetSup.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
        province: targetSup.province.slice(0, VALIDATION_LIMITS.PROVINCE_MAX),
        lat: targetSup.lat,
        lng: targetSup.lng,
        deliveryRadiusKm: targetSup.deliveryRadiusKm,
        deliveryFeeZAR: targetSup.deliveryFeeZAR,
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
      setStatusMessage(`Added "${cleanName}" (${CATEGORY_LABELS[itemCategory]}) to your live store.`);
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
    <section id="supplier-portal" className="py-12 border-t border-slate-200 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-amber-700 mb-1.5">
              Supplier Inventory &amp; Dispatch Console
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              Add Your Own Stock &amp; Manage Customer Orders
            </h2>
          </div>
        </div>

        {!user ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <h3 className="text-lg font-semibold text-slate-900">
                Sign in to add your own electrical items and manage live stock
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Sign in to list your own MCB breakers, MCCB breakers, DB&apos;s, cables, LED lights, electrical accessories, switchgear, and VSD drives directly into your store categories, update quantities, and manage dispatch orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-5 py-2.5 text-sm font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => setActiveTab('add-item')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'add-item' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Add Your Own Item
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('stock')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'stock' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Live Stock ({myItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('add-branch')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'add-branch' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Register Branch ({cloudOwnedSuppliers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'orders' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Orders &amp; Dispatch ({orders.length})
                </button>
              </div>

              <span className="text-xs text-slate-500">
                Signed in as {user.displayName || user.email}
              </span>
            </div>

            {(statusMessage || errorMessage) && (
              <div className={`px-4 py-2.5 text-xs border-b border-slate-200 ${errorMessage ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800'}`}>
                {errorMessage || statusMessage}
              </div>
            )}

            <div className="p-6">
              {activeTab === 'stock' && (
                <div>
                  {myItems.length === 0 ? (
                    <div className="text-center py-8">
                      <Store className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                      <p className="text-sm font-medium text-slate-900">
                        No live inventory items added yet
                      </p>
                      <p className="text-xs text-slate-500 mt-1 mb-4">
                        All sample stock has been cleared. Add your own electrical products to publish them directly into your store categories.
                      </p>
                      <div className="flex flex-wrap justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('add-item')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Add Your Own Item
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('add-branch')}
                          className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                        >
                          Register Custom Branch
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
                        <button
                          type="button"
                          onClick={() => setActiveTab('add-item')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700"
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
                            Remove All Live Items ({myItems.length})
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
                            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                              <th className="py-2.5 pr-4">Item &amp; SKU</th>
                              <th className="py-2.5 px-4">Category</th>
                              <th className="py-2.5 px-4">Branch</th>
                              <th className="py-2.5 px-4 text-right">Price (ZAR)</th>
                              <th className="py-2.5 px-4 text-right">Real-Time Stock</th>
                              <th className="py-2.5 pl-4 text-right">Actions</th>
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
                                  {item.supplierName} ({item.suburb})
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                                  {formatZAR(item.priceZAR)}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums">
                                  <span
                                    className={
                                      item.stockQty === 0
                                        ? 'text-red-700 font-semibold'
                                        : item.stockQty <= 8
                                        ? 'text-amber-700 font-semibold'
                                        : 'text-emerald-700 font-semibold'
                                    }
                                  >
                                    {item.stockQty} {item.unit}
                                  </span>
                                </td>
                                <td className="py-3 pl-4">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleAdjustStock(item, -1)}
                                      disabled={item.stockQty <= 0}
                                      aria-label={`Decrease stock for ${item.name}`}
                                      className="p-1.5 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleAdjustStock(item, 1)}
                                      aria-label={`Increase stock for ${item.name}`}
                                      className="p-1.5 border border-slate-200 rounded hover:bg-slate-100"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleAdjustStock(item, 10)}
                                      className="px-2 py-1 text-xs font-mono border border-slate-200 rounded hover:bg-slate-100"
                                    >
                                      +10
                                    </button>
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

              {activeTab === 'add-branch' && (
                <form onSubmit={handleCreateBranch} className="max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Supplier Business Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.NAME_MAX}
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      placeholder="e.g. Umhlanga Trade Electrical"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Branch Code
                    </label>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.BRANCH_CODE_MAX}
                      value={branchCode}
                      onChange={(e) => setBranchCode(e.target.value)}
                      placeholder="e.g. KZN-UMH-01"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      South African Hub Area
                    </label>
                    <select
                      value={branchPresetIdx}
                      onChange={(e) => setBranchPresetIdx(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                    >
                      {SA_CITY_PRESETS.map((p, i) => (
                        <option key={p.label} value={i}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Physical Street Address
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.STREET_ADDRESS_MAX}
                      value={branchAddress}
                      onChange={(e) => setBranchAddress(e.target.value)}
                      placeholder="e.g. 22 Meridian Drive, Umhlanga Ridge"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Delivery Radius (km)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={branchRadius}
                      onChange={(e) => setBranchRadius(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Local Delivery Fee (ZAR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25000}
                      value={branchFee}
                      onChange={(e) => setBranchFee(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Free Delivery Over (ZAR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={branchFreeThreshold}
                      onChange={(e) => setBranchFreeThreshold(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2 text-sm font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                    >
                      Save Supplier Branch
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'add-item' && (
                <form onSubmit={handleCreateItem} className="max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Stocking Branch
                      </label>
                      <button
                        type="button"
                        onClick={() => setActiveTab('add-branch')}
                        className="text-xs font-medium text-amber-700 hover:text-amber-800 underline underline-offset-2"
                      >
                        + Register your own custom branch
                      </button>
                    </div>
                    <select
                      value={selectedSupplierId || branchChoices[0]?.id}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                    >
                      {branchChoices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.suburb}, {s.city}
                        </option>
                      ))}
                    </select>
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
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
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
                      placeholder="e.g. CBI-electric, Aberdare, Schneider Electric"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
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
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as ElectricalCategory)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                    >
                      {(Object.keys(CATEGORY_LABELS) as ElectricalCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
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
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Unit Price (ZAR)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={2000000}
                      step="0.01"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="e.g. 125"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Live Stock Qty</label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={100000}
                      value={itemStock}
                      onChange={(e) => setItemStock(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Technical Specs &amp; SABS Standard</label>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.SPECS_MAX}
                      value={itemSpecs}
                      onChange={(e) => setItemSpecs(e.target.value)}
                      placeholder="e.g. SANS 60898 · 6kA · DIN Rail Mount"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 text-sm font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 disabled:opacity-50"
                    >
                      {submitting ? 'Publishing Item...' : 'Publish Item to Live Catalog'}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'orders' && (
                <div>
                  {orders.length === 0 ? (
                    <div className="text-center py-8">
                      <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                      <p className="text-sm font-medium text-slate-900">No orders yet</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Orders you place or receive for your branches appear here with live dispatch status.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {orders.map((order) => {
                        const isSupplierOwner = user.uid === order.supplierOwnerUid;
                        const isTerminal = order.status === 'delivered' || order.status === 'cancelled';
                        return (
                          <div key={order.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                              <div className="text-sm font-semibold text-slate-900">
                                {order.quantity} × {order.itemName}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                Supplier: {order.supplierName} · {order.fulfillmentType === 'delivery' ? `Deliver to ${order.deliveryAddress}` : 'Branch Collection'}
                              </div>
                              <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                                Total: {formatZAR(order.totalZAR)} · Status: <span className="font-semibold text-slate-900 capitalize">{order.status}</span>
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
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Confirm
                                  </button>
                                )}
                                {(order.status === 'pending' || order.status === 'confirmed') && (
                                  <button
                                    type="button"
                                    onClick={() => void handleOrderStatus(order, 'dispatched')}
                                    className="px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded hover:bg-amber-700"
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
