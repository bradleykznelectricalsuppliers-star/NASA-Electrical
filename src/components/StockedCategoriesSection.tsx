import React, { useMemo } from 'react';
import { Minus, Plus, ShoppingCart, Truck, X } from 'lucide-react';
import { formatZAR } from '../data/saCatalog';
import {
  CartEntry,
  ElectricalCategory,
  EnrichedInventoryItem,
} from '../types/electrical';
import { ProductVisual } from './ProductVisual';

interface StockedCategoriesSectionProps {
  items: EnrichedInventoryItem[];
  activeCategory: 'all' | ElectricalCategory;
  searchQuery: string;
  onClearSearch: () => void;
  onSelectCategory: (category: 'all' | ElectricalCategory) => void;
  onAddItemInCategory: (category: ElectricalCategory) => void;
  cart: CartEntry[];
  onAddToCart: (item: EnrichedInventoryItem) => void;
  onUpdateCartQty: (itemId: string, nextQty: number) => void;
  onOpenCart: () => void;
}

const CablesIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-8 h-8 text-blue-950" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="20" cy="20" r="13" />
    <circle cx="20" cy="20" r="7" />
    <circle cx="17" cy="18" r="1.5" stroke="#2563eb" />
    <circle cx="23" cy="18" r="1.5" stroke="#2563eb" />
    <circle cx="20" cy="23" r="1.5" stroke="#2563eb" />
  </svg>
);

export const StockedCategoriesSection: React.FC<StockedCategoriesSectionProps> = ({
  items,
  searchQuery,
  onClearSearch,
  onAddItemInCategory,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onOpenCart,
}) => {
  const cableItems = useMemo(
    () =>
      items
        .filter((i) => i.category === 'cables-wiring')
        .sort((a, b) => a.priceZAR - b.priceZAR),
    [items]
  );

  const minPriceZAR = cableItems.length > 0 ? cableItems[0].priceZAR : null;
  const trimmedQuery = searchQuery.trim().toLowerCase();

  const visibleItems = useMemo(() => {
    if (!trimmedQuery) return cableItems;
    return cableItems.filter((item) => {
      const hay = `${item.name} ${item.brand} ${item.sku} ${item.specs} ${item.unit}`.toLowerCase();
      return hay.includes(trimmedQuery);
    });
  }, [cableItems, trimmedQuery]);

  return (
    <section id="stocked-items" className="py-12 border-b border-blue-100 bg-blue-50/40">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-blue-700 mb-1.5">
              NASA Electrical · Durban · Category: Cables
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-blue-950 tracking-tight">
              Cables (100 Meter Rolls)
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
              Browse NASA Cables With SABS Approval supplied by NASA Electrical in Durban. All prices exclude 15% VAT (added at cart checkout).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onAddItemInCategory('cables-wiring')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Cable Item</span>
            </button>
            {trimmedQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-blue-200 bg-white text-blue-900 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Search</span>
              </button>
            )}
          </div>
        </div>

        {/* Single Category Summary Banner */}
        <div className="bg-white border border-blue-200 rounded-lg p-5 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-md border border-blue-200 bg-blue-50/70 flex items-center justify-center shrink-0">
              <CablesIcon />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-blue-950 tracking-tight">Cables</h3>
                <span className="text-xs font-mono text-blue-700 font-semibold">
                  · SABS 1507 Copper · 100m Rolls
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                1mm–6mm House Wire (100m rolls) and 1.5mm–2.5mm UV-resistant Surfix surface cable rolls.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
            <span className="text-blue-950 font-semibold">{cableItems.length} items</span>
            {minPriceZAR !== null && (
              <>
                <span aria-hidden="true" className="text-blue-200">·</span>
                <span className="text-blue-700 font-semibold">
                  From {formatZAR(minPriceZAR)} Excl. VAT
                </span>
              </>
            )}
          </div>
        </div>

        {/* Cables Product Grid */}
        {visibleItems.length === 0 ? (
          <div className="bg-white border border-blue-200 rounded-lg p-8 text-center">
            <p className="text-sm font-semibold text-blue-950">
              {trimmedQuery
                ? `No cables match "${searchQuery.trim()}"`
                : 'No cable items added yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {trimmedQuery
                ? 'Clear your search filter to view all stocked 100m cable rolls.'
                : 'Add your cable SKUs and ZAR pricing below.'}
            </p>
            {trimmedQuery ? (
              <button
                type="button"
                onClick={onClearSearch}
                className="px-4 py-2 text-xs font-semibold bg-blue-900 text-white rounded-md hover:bg-blue-800"
              >
                Show All Cables
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddItemInCategory('cables-wiring')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Cable Item</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((item) => {
              const cartEntry = cart.find((c) => c.item.id === item.id);
              return (
                <article
                  key={item.id}
                  className="group bg-white border border-blue-200 rounded-lg overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <ProductVisual category={item.category} name={item.name} />
                    <div className="p-5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                        <span className="font-medium text-blue-900">{item.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{item.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.unit}</span>
                      </div>
                      <h4 className="mt-2 text-base font-semibold text-blue-950 leading-snug">
                        {item.name}
                      </h4>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {item.specs}
                      </p>
                      <div className="mt-4 pt-3.5 border-t border-blue-100 flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                          <Truck className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                          <span>NASA Electrical · Durban</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-blue-50/60 border-t border-blue-100 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono tabular-nums text-lg font-bold text-blue-950">
                        {formatZAR(item.priceZAR)}
                      </div>
                      <div className="text-xs text-slate-500">Excl. 15% VAT · per {item.unit}</div>
                    </div>

                    {cartEntry ? (
                      <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center border border-blue-200 bg-white rounded-md">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCartQty(item.id, cartEntry.quantity - 1)
                            }
                            aria-label={`Decrease quantity for ${item.name}`}
                            className="p-1.5 text-blue-900 hover:bg-blue-50 rounded-l-md"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-xs font-mono tabular-nums font-semibold text-blue-950">
                            {cartEntry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCartQty(item.id, cartEntry.quantity + 1)
                            }
                            aria-label={`Increase quantity for ${item.name}`}
                            className="p-1.5 text-blue-900 hover:bg-blue-50 rounded-r-md"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenCart}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 whitespace-nowrap"
                        >
                          View Cart
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddToCart(item)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-blue-900 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Add to Cart</span>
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
  );
};
