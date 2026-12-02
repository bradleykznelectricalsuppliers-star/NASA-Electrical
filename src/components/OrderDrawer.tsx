import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { BASELINE_INVENTORY, BASELINE_SUPPLIERS, formatZAR } from '../data/saCatalog';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  CartEntry,
  CustomerLocation,
  OrderRecord,
  PaymentMethod,
  PaymentStatus,
  VALIDATION_LIMITS,
} from '../types/electrical';

interface OrderDrawerProps {
  open: boolean;
  initialTab?: 'bag' | 'orders';
  onClose: () => void;
  cart: CartEntry[];
  orders: OrderRecord[];
  onUpdateQty: (itemId: string, nextQty: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  customerLocation: CustomerLocation;
  user: User | null;
  onSignIn: () => Promise<void>;
  hasCloudData: boolean;
}

interface ConfirmedReceipt {
  orderRef: string;
  paymentReference: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalZAR: number;
}

const SA_BANKS = [
  'FNB',
  'Standard Bank',
  'Absa',
  'Nedbank',
  'Capitec',
  'Investec',
] as const;

export const OrderDrawer: React.FC<OrderDrawerProps> = ({
  open,
  initialTab = 'bag',
  onClose,
  cart,
  orders,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  customerLocation,
  user,
  onSignIn,
  hasCloudData,
}) => {
  const [drawerTab, setDrawerTab] = useState<'bag' | 'orders'>(initialTab);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(customerLocation.label);

  // Online Payment State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [cardholderName, setCardholderName] = useState(user?.displayName || '');
  const [cardLast4, setCardLast4] = useState('4242');
  const [cardExpiry, setCardExpiry] = useState('08/28');
  const [bankName, setBankName] = useState<string>(SA_BANKS[0]);
  const [tradeRefNote, setTradeRefNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] = useState<ConfirmedReceipt | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDrawerTab(initialTab);
    }
  }, [open, initialTab]);

  const bagItemCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  const handleCancelOrder = async (order: OrderRecord) => {
    if (!user || order.status !== 'pending' || order.customerUid !== user.uid) return;
    setCancellingId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setCancellingId(null);
    }
  };

  const summary = useMemo(() => {
    const subtotal = cart.reduce((sum, entry) => sum + entry.item.priceZAR * entry.quantity, 0);
    const supplierFees: Record<
      string,
      { name: string; fee: number; threshold: number; branchTotal: number; eligible: boolean }
    > = {};

    for (const entry of cart) {
      const supId = entry.item.supplierId;
      if (!supplierFees[supId]) {
        supplierFees[supId] = {
          name: entry.item.supplierName,
          fee: entry.item.deliveryFeeZAR,
          threshold: entry.item.supplier?.freeDeliveryThresholdZAR ?? 3000,
          branchTotal: 0,
          eligible: entry.item.withinDeliveryZone,
        };
      }
      supplierFees[supId].branchTotal += entry.item.priceZAR * entry.quantity;
    }

    let deliveryTotal = 0;
    let hasOutOfZoneItem = false;
    if (fulfillmentType === 'delivery') {
      for (const s of Object.values(supplierFees)) {
        if (!s.eligible) {
          hasOutOfZoneItem = true;
        }
        if (s.branchTotal < s.threshold) {
          deliveryTotal += s.fee;
        }
      }
    }

    return {
      subtotal,
      deliveryTotal,
      grandTotal: subtotal + deliveryTotal,
      hasOutOfZoneItem,
      branchBreakdown: Object.entries(supplierFees).map(([id, data]) => ({
        supplierId: id,
        ...data,
        remainingForFree: Math.max(0, data.threshold - data.branchTotal),
      })),
    };
  }, [cart, fulfillmentType]);

  if (!open) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!user) {
      await onSignIn();
      return;
    }

    const cleanName = (customerName.trim() || user.displayName || 'Trade Customer').slice(
      0,
      VALIDATION_LIMITS.NAME_MAX
    );
    const cleanPhone = customerPhone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX);
    const cleanAddress = (deliveryAddress.trim() || customerLocation.label).slice(
      0,
      VALIDATION_LIMITS.ADDRESS_MAX
    );

    if (cleanPhone.length < 6 || cleanAddress.length < 4) {
      setCheckoutError('Please provide a valid South African phone number and delivery address.');
      return;
    }

    const cleanHolder = (cardholderName.trim() || cleanName).slice(0, VALIDATION_LIMITS.NAME_MAX);
    const cleanLast4 = cardLast4.replace(/\D/g, '').slice(-4);
    if (paymentMethod === 'card') {
      if (cleanHolder.length < 2 || !/^\d{4}$/.test(cleanLast4)) {
        setCheckoutError('Please enter cardholder name and a 4-digit card reference (e.g. 4242).');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setCheckoutError('Please enter card expiry in MM/YY format.');
        return;
      }
    }

    setSubmitting(true);
    setCheckoutError(null);

    try {
      // 1. Server-side Payment Authorization (token-verified; never sends PAN or CVV)
      const idToken = await user.getIdToken();
      const authResp = await fetch('/api/payments/authorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          amountZAR: summary.grandTotal,
          paymentMethod,
          cardholderName: paymentMethod === 'card' ? cleanHolder : undefined,
          cardLast4: paymentMethod === 'card' ? cleanLast4 : undefined,
          bankName: paymentMethod === 'instant_eft' ? bankName : undefined,
        }),
      });

      const authPayload = (await authResp.json()) as {
        authorized?: boolean;
        paymentReference?: string;
        paymentMethod?: PaymentMethod;
        paymentStatus?: PaymentStatus;
        error?: string;
      };

      if (!authResp.ok || !authPayload.authorized || !authPayload.paymentReference) {
        setCheckoutError(authPayload.error || 'Online payment authorization was declined.');
        return;
      }

      const verifiedRef = authPayload.paymentReference.slice(0, VALIDATION_LIMITS.PAYMENT_REF_MAX);
      const verifiedStatus: PaymentStatus = authPayload.paymentStatus || 'paid';

      // 2. Atomic Firestore writeBatch for inventory decrement + order persistence
      const batch = writeBatch(db);

      if (!hasCloudData) {
        const seededSupIds: Record<string, boolean> = {};
        for (const entry of cart) {
          if (entry.item.source === 'baseline') {
            if (!seededSupIds[entry.item.supplierId]) {
              seededSupIds[entry.item.supplierId] = true;
              const baseSup =
                BASELINE_SUPPLIERS.find((s) => s.id === entry.item.supplierId) ??
                entry.item.supplier;
              if (baseSup) {
                batch.set(doc(db, 'suppliers', baseSup.id), {
                  ownerUid: user.uid,
                  name: baseSup.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
                  branchCode: baseSup.branchCode.slice(0, VALIDATION_LIMITS.BRANCH_CODE_MAX),
                  city: baseSup.city.slice(0, VALIDATION_LIMITS.CITY_MAX),
                  suburb: baseSup.suburb.slice(0, VALIDATION_LIMITS.SUBURB_MAX),
                  province: baseSup.province.slice(0, VALIDATION_LIMITS.PROVINCE_MAX),
                  streetAddress: baseSup.streetAddress.slice(0, VALIDATION_LIMITS.STREET_ADDRESS_MAX),
                  lat: baseSup.lat,
                  lng: baseSup.lng,
                  deliveryRadiusKm: baseSup.deliveryRadiusKm,
                  deliveryFeeZAR: baseSup.deliveryFeeZAR,
                  freeDeliveryThresholdZAR: baseSup.freeDeliveryThresholdZAR,
                  sameDayDelivery: baseSup.sameDayDelivery,
                  sabsCertified: baseSup.sabsCertified,
                  rating: baseSup.rating,
                  hours: baseSup.hours.slice(0, VALIDATION_LIMITS.HOURS_MAX),
                  isActive: true,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }

            const baseItem =
              BASELINE_INVENTORY.find((i) => i.id === entry.item.id) ?? entry.item;
            const nextStock = Math.max(0, baseItem.stockQty - entry.quantity);
            batch.set(doc(db, 'inventory', baseItem.id), {
              supplierId: baseItem.supplierId,
              ownerUid: user.uid,
              supplierName: baseItem.supplierName.slice(0, VALIDATION_LIMITS.NAME_MAX),
              sku: baseItem.sku.slice(0, VALIDATION_LIMITS.SKU_MAX),
              name: baseItem.name.slice(0, VALIDATION_LIMITS.ITEM_NAME_MAX),
              brand: baseItem.brand.slice(0, VALIDATION_LIMITS.BRAND_MAX),
              category: baseItem.category,
              specs: baseItem.specs.slice(0, VALIDATION_LIMITS.SPECS_MAX),
              unit: baseItem.unit.slice(0, VALIDATION_LIMITS.UNIT_MAX),
              priceZAR: baseItem.priceZAR,
              stockQty: nextStock,
              city: baseItem.city,
              suburb: baseItem.suburb,
              province: baseItem.province,
              lat: baseItem.lat,
              lng: baseItem.lng,
              deliveryRadiusKm: baseItem.deliveryRadiusKm,
              deliveryFeeZAR: baseItem.deliveryFeeZAR,
              isActive: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const firstOrderRef = doc(collection(db, 'orders'));
      const chargedBranchIds = new Set<string>();
      const branchTotals = new Map<string, number>();
      for (const entry of cart) {
        branchTotals.set(
          entry.item.supplierId,
          (branchTotals.get(entry.item.supplierId) ?? 0) + entry.item.priceZAR * entry.quantity
        );
      }

      cart.forEach((entry, index) => {
        const orderRef = index === 0 ? firstOrderRef : doc(collection(db, 'orders'));
        const itemSubtotal = entry.item.priceZAR * entry.quantity;
        const threshold = entry.item.supplier?.freeDeliveryThresholdZAR ?? 3000;
        const branchTotal = branchTotals.get(entry.item.supplierId) ?? itemSubtotal;
        let fee = 0;
        if (
          fulfillmentType === 'delivery' &&
          branchTotal < threshold &&
          !chargedBranchIds.has(entry.item.supplierId)
        ) {
          fee = entry.item.deliveryFeeZAR;
          chargedBranchIds.add(entry.item.supplierId);
        }
        const supplierOwnerUid =
          entry.item.source === 'baseline' ? user.uid : entry.item.ownerUid;

        batch.set(orderRef, {
          customerUid: user.uid,
          customerName: cleanName,
          customerEmail: (user.email || 'orders@nasaelectricalsa.com').slice(
            0,
            VALIDATION_LIMITS.EMAIL_MAX
          ),
          customerPhone: cleanPhone,
          deliveryAddress: cleanAddress,
          customerLat: customerLocation.lat,
          customerLng: customerLocation.lng,
          supplierId: entry.item.supplierId,
          supplierOwnerUid,
          supplierName: entry.item.supplierName.slice(0, VALIDATION_LIMITS.NAME_MAX),
          itemId: entry.item.id,
          itemName: entry.item.name.slice(0, VALIDATION_LIMITS.ITEM_NAME_MAX),
          quantity: entry.quantity,
          unitPriceZAR: entry.item.priceZAR,
          deliveryFeeZAR: fee,
          totalZAR: itemSubtotal + fee,
          distanceKm: Number(entry.item.distanceKm.toFixed(1)),
          fulfillmentType,
          paymentMethod,
          paymentStatus: verifiedStatus,
          paymentReference: verifiedRef,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (entry.item.source === 'firestore') {
          const nextQty = Math.max(0, entry.item.stockQty - entry.quantity);
          batch.update(doc(db, 'inventory', entry.item.id), {
            stockQty: nextQty,
            updatedAt: serverTimestamp(),
          });
        }
      });

      await batch.commit();
      setConfirmedReceipt({
        orderRef: firstOrderRef.id.slice(0, 8).toUpperCase(),
        paymentReference: verifiedRef,
        paymentMethod,
        paymentStatus: verifiedStatus,
        totalZAR: summary.grandTotal,
      });
      onClearCart();
    } catch (err) {
      setCheckoutError('Could not complete checkout. Please verify stock availability and try again.');
      handleFirestoreError(err, OperationType.WRITE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-label="NasaElectricalSA.com checkout and online payment"
    >
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-slate-900" />
            <h2 className="text-base font-semibold text-slate-900">
              NasaElectricalSA.com Shopping Cart
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedReceipt(null);
              onClose();
            }}
            aria-label="Close shopping cart"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDrawerTab('bag')}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
              drawerTab === 'bag'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Shopping Cart ({bagItemCount})
          </button>
          <button
            type="button"
            onClick={() => setDrawerTab('orders')}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
              drawerTab === 'orders'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Orders ({orders.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {drawerTab === 'orders' ? (
            !user ? (
              <div className="py-12 text-center">
                <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
                <p className="text-sm font-medium text-slate-900">
                  Sign in to view your live orders and receipts
                </p>
                <p className="text-xs text-slate-500 mt-1 mb-5">
                  Track payment status, dispatch progress, and branch collection references across South Africa.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
                >
                  Sign in with Google
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="py-12 text-center">
                <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
                <p className="text-sm font-medium text-slate-900">No orders placed yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Your confirmed orders, payment references, and delivery status updates will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                {orders.map((order) => (
                  <div key={order.id} className="p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 leading-snug">
                          {order.quantity} × {order.itemName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {order.supplierName} ·{' '}
                          {order.fulfillmentType === 'delivery'
                            ? `Delivery (${order.distanceKm.toFixed(1)} km)`
                            : 'Branch Pickup'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-bold text-slate-900 whitespace-nowrap">
                        {formatZAR(order.totalZAR)}
                      </span>
                    </div>

                    <div className="text-xs font-mono text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>Ref: {order.paymentReference}</span>
                      <span aria-hidden="true">·</span>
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
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-semibold text-slate-900">
                        {order.status}
                      </span>
                    </div>

                    {order.status === 'pending' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={() => void handleCancelOrder(order)}
                          className="text-xs font-medium text-red-700 hover:underline disabled:opacity-50"
                        >
                          {cancellingId === order.id ? 'Cancelling...' : 'Cancel Pending Order'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : confirmedReceipt ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-slate-900">
                Order #{confirmedReceipt.orderRef} Confirmed
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Real-time stock has been reserved and your dispatch request has been sent to the supplying branch.
              </p>

              <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-md text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Reference</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {confirmedReceipt.paymentReference}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="font-medium text-slate-900">
                    {confirmedReceipt.paymentMethod === 'card'
                      ? 'Online Card'
                      : confirmedReceipt.paymentMethod === 'instant_eft'
                      ? 'Instant EFT'
                      : 'Trade EFT Invoice'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status</span>
                  <span
                    className={`font-semibold ${
                      confirmedReceipt.paymentStatus === 'paid'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {confirmedReceipt.paymentStatus === 'paid'
                      ? 'Paid Online'
                      : 'Pending Trade EFT'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="font-semibold text-slate-700">Total Authorized</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatZAR(confirmedReceipt.totalZAR)}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedReceipt(null);
                    setDrawerTab('orders');
                  }}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50"
                >
                  Track My Order
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedReceipt(null);
                    onClose();
                  }}
                  className="px-5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingCart className="w-9 h-9 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-900">Your shopping cart is empty</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Add stocked electrical items from nearby South African suppliers to pay online and schedule local delivery.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  document.getElementById('find-items')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
              >
                Browse Electrical Catalog
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 font-mono tabular-nums">
                  {cart.length} {cart.length === 1 ? 'SKU' : 'SKUs'} · {bagItemCount}{' '}
                  {bagItemCount === 1 ? 'unit' : 'units'}
                </span>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs font-medium text-red-700 hover:underline"
                >
                  Clear Cart
                </button>
              </div>

              {fulfillmentType === 'delivery' && summary.branchBreakdown.length > 0 && (
                <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                  {summary.branchBreakdown.map((b) => (
                    <div key={b.supplierId} className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 truncate">{b.name}</span>
                      {b.remainingForFree === 0 ? (
                        <span className="font-semibold text-emerald-700 whitespace-nowrap">
                          Free delivery unlocked
                        </span>
                      ) : (
                        <span className="text-slate-600 font-mono tabular-nums whitespace-nowrap">
                          Add {formatZAR(b.remainingForFree)} for free delivery
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                {cart.map(({ item, quantity }) => (
                  <div key={item.id} className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-900 leading-snug">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.supplierName} · {item.distanceKm.toFixed(1)} km
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 rounded">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, Math.max(1, quantity - 1))}
                          className="p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-mono tabular-nums font-medium">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, Math.min(item.stockQty, quantity + 1))}
                          disabled={quantity >= item.stockQty}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {formatZAR(item.priceZAR * quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setFulfillmentType('delivery')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                    fulfillmentType === 'delivery'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Local Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType('pickup')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                    fulfillmentType === 'pickup'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Trade Counter Pickup
                </button>
              </div>

              {summary.hasOutOfZoneItem && fulfillmentType === 'delivery' && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5">
                  One or more items are outside the supplier&apos;s standard local radius. Consider switching to Trade Counter Pickup or selecting a closer branch.
                </p>
              )}

              <form onSubmit={handleCheckout} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Sipho Nkosi"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    SA Mobile / Site Phone
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={VALIDATION_LIMITS.PHONE_MAX}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 082 555 0194"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {fulfillmentType === 'delivery'
                      ? 'Site Delivery Address'
                      : 'Billing Suburb / City'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="e.g. 15 Rivonia Rd, Sandton"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                  />
                </div>

                {/* Online Payment Section */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      Online Payment (ZAR)
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Lock className="w-3 h-3" />
                      Tokenized Checkout
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`px-2 py-2 text-xs font-medium rounded-md border flex flex-col items-center gap-1 transition-colors ${
                        paymentMethod === 'card'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('instant_eft')}
                      className={`px-2 py-2 text-xs font-medium rounded-md border flex flex-col items-center gap-1 transition-colors ${
                        paymentMethod === 'instant_eft'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Instant EFT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('trade_eft')}
                      className={`px-2 py-2 text-xs font-medium rounded-md border flex flex-col items-center gap-1 transition-colors ${
                        paymentMethod === 'trade_eft'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Trade EFT</span>
                    </button>
                  </div>

                  {paymentMethod === 'card' && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Cardholder Name
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={VALIDATION_LIMITS.NAME_MAX}
                          value={cardholderName}
                          onChange={(e) => setCardholderName(e.target.value)}
                          placeholder="Name on Visa / Mastercard"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Card Last 4 Digits
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            required
                            value={cardLast4}
                            onChange={(e) =>
                              setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            placeholder="4242"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Expiry (MM/YY)
                          </label>
                          <input
                            type="text"
                            maxLength={5}
                            required
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="08/28"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        For your security, only your tokenized last-4 reference is authorized; full PAN &amp; CVV are never stored.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'instant_eft' && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Select South African Bank
                      </label>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                      >
                        {SA_BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank} Instant EFT
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-500">
                        Instant payment confirmation releases warehouse dispatch immediately.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'trade_eft' && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Contractor PO / Wireman Ref (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={tradeRefNote}
                        onChange={(e) => setTradeRefNote(e.target.value)}
                        placeholder="e.g. PO-2025-SANDTON"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                      />
                      <p className="text-[11px] text-slate-500">
                        Reserves stock now and generates an EFT payment reference for settlement prior to dispatch.
                      </p>
                    </div>
                  )}
                </div>

                {checkoutError && <p className="text-xs text-red-700">{checkoutError}</p>}

                <div className="pt-3 border-t border-slate-200 space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Items Subtotal</span>
                    <span className="font-mono tabular-nums">{formatZAR(summary.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span className="font-mono tabular-nums">
                      {summary.deliveryTotal === 0 ? 'Free' : formatZAR(summary.deliveryTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-900 pt-1.5 border-t border-slate-100">
                    <span>Total (Incl. VAT)</span>
                    <span className="font-mono tabular-nums">{formatZAR(summary.grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 disabled:opacity-60 transition-colors"
                >
                  {!user
                    ? 'Sign in with Google to Pay & Reserve'
                    : submitting
                    ? 'Authorizing Payment...'
                    : paymentMethod === 'trade_eft'
                    ? `Reserve Stock (${formatZAR(summary.grandTotal)} Trade EFT)`
                    : `Pay ${formatZAR(summary.grandTotal)} & Reserve Stock`}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
