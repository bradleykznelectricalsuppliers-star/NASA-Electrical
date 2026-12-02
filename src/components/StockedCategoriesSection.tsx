import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Plus } from 'lucide-react';
import { formatZAR } from '../data/saCatalog';
import {
  CATEGORY_LABELS,
  ElectricalCategory,
  EnrichedInventoryItem,
} from '../types/electrical';

interface StockedCategoryConfig {
  id: ElectricalCategory;
  code: string;
  specSummary: string;
  keyLines: string;
}

const STOCKED_DEPARTMENT_LIST: StockedCategoryConfig[] = [
  {
    id: 'mcb-breakers',
    code: '01',
    specSummary: 'SANS 60898 · 6kA & 10kA Curve C DIN-Rail',
    keyLines: 'Single-pole & 3-pole miniature circuit breakers (10A–63A) from CBI-electric and Schneider Acti9.',
  },
  {
    id: 'mccb-breakers',
    code: '02',
    specSummary: 'IEC 60947-2 · 25kA–36kA 3-Pole Industrial',
    keyLines: 'Adjustable thermal-magnetic moulded case breakers (100A–250A) for main incomers and panels.',
  },
  {
    id: 'db-boards',
    code: '03',
    specSummary: 'CoC Compliant · Flush & Surface Enclosures',
    keyLines: '12-way & 18-way steel and insulated distribution boards with brass earth/neutral bars.',
  },
  {
    id: 'cables-wiring',
    code: '04',
    specSummary: 'SABS 1507 Copper · 300/500V & 600/1000V',
    keyLines: 'Twin & Earth (1.5–4mm²), UV Surfix rolls, and 4-core SWA steel wire armoured underground cable.',
  },
  {
    id: 'lighting',
    code: '05',
    specSummary: 'IP65 Coastal & 4000K Commercial LED',
    keyLines: 'High-output 100W security LED floodlights, flicker-free recessed office panels, and drivers.',
  },
  {
    id: 'conduit-accessories',
    code: '06',
    specSummary: 'SABS 950 & SANS 164 · Contractor Bulk',
    keyLines: '20mm heavy-duty PVC electrical conduit bundles, Veti 4×4 double sockets, saddles, and glands.',
  },
  {
    id: 'switchgear-breakers',
    code: '07',
    specSummary: 'SANS 556-1 & SANS 10142-1 Protection',
    keyLines: '63A 30mA earth leakage units, Type 2 40kA AC surge arrestors, and generator changeover switches.',
  },
  {
    id: 'vsd-drives',
    code: '08',
    specSummary: 'Single-to-3-Phase & 380V Vector Control',
    keyLines: 'WEG CFW300 and Schneider Altivar variable speed drives (2.2kW–7.5kW) for pumps, fans, and motors.',
  },
];

interface StockedCategoriesSectionProps {
  items: EnrichedInventoryItem[];
  activeCategory: 'all' | ElectricalCategory;
  onSelectCategory: (category: 'all' | ElectricalCategory) => void;
  onAddItemInCategory: (category: ElectricalCategory) => void;
}

const CategoryIcon: React.FC<{ category: ElectricalCategory }> = ({ category }) => {
  switch (category) {
    case 'mcb-breakers':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="12" y="4" width="16" height="32" rx="2" />
          <line x1="12" y1="12" x2="28" y2="12" />
          <line x1="12" y1="28" x2="28" y2="28" />
          <rect x="16" y="16" width="8" height="8" rx="1" stroke="#d97706" />
        </svg>
      );
    case 'mccb-breakers':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="6" y="4" width="28" height="32" rx="2" />
          <line x1="15" y1="4" x2="15" y2="36" />
          <line x1="25" y1="4" x2="25" y2="36" />
          <rect x="12" y="15" width="16" height="9" rx="1" fill="white" stroke="#d97706" />
        </svg>
      );
    case 'db-boards':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="4" y="6" width="32" height="28" rx="2" />
          <line x1="9" y1="13" x2="31" y2="13" />
          <rect x="9" y="17" width="6" height="11" rx="1" />
          <rect x="17" y="17" width="6" height="11" rx="1" />
          <rect x="25" y="17" width="6" height="11" rx="1" stroke="#d97706" />
        </svg>
      );
    case 'cables-wiring':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="20" cy="20" r="13" />
          <circle cx="20" cy="20" r="7" />
          <circle cx="17" cy="18" r="1.5" stroke="#d97706" />
          <circle cx="23" cy="18" r="1.5" stroke="#d97706" />
          <circle cx="20" cy="23" r="1.5" stroke="#d97706" />
        </svg>
      );
    case 'lighting':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="7" y="8" width="26" height="14" rx="2" />
          <line x1="12" y1="15" x2="28" y2="15" stroke="#d97706" />
          <line x1="14" y1="26" x2="11" y2="33" />
          <line x1="20" y1="26" x2="20" y2="34" />
          <line x1="26" y1="26" x2="29" y2="33" />
        </svg>
      );
    case 'conduit-accessories':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M6 14 H26 A6 6 0 0 1 32 20 V34" />
          <path d="M6 20 H24 A2 2 0 0 1 26 22 V34" />
          <rect x="11" y="11" width="7" height="12" rx="1" stroke="#d97706" />
        </svg>
      );
    case 'switchgear-breakers':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="8" y="6" width="24" height="28" rx="2" />
          <path d="M21 12 L15 21 H20 L18 28 L25 19 H20 Z" stroke="#d97706" />
        </svg>
      );
    case 'vsd-drives':
      return (
        <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="8" y="5" width="24" height="30" rx="2" />
          <rect x="12" y="9" width="16" height="8" rx="1" stroke="#d97706" />
          <circle cx="20" cy="25" r="4.5" />
          <line x1="13" y1="32" x2="27" y2="32" />
        </svg>
      );
    default:
      return null;
  }
};

export const StockedCategoriesSection: React.FC<StockedCategoriesSectionProps> = ({
  items,
  activeCategory,
  onSelectCategory,
  onAddItemInCategory,
}) => {
  const statsByCategory = useMemo(() => {
    const map: Record<
      string,
      {
        skuCount: number;
        totalUnits: number;
        minPriceZAR: number | null;
        sampleItems: EnrichedInventoryItem[];
      }
    > = {};

    for (const dept of STOCKED_DEPARTMENT_LIST) {
      const catItems = items
        .filter((i) => i.category === dept.id)
        .sort((a, b) => a.priceZAR - b.priceZAR);
      const totalUnits = catItems.reduce((sum, i) => sum + i.stockQty, 0);
      map[dept.id] = {
        skuCount: catItems.length,
        totalUnits,
        minPriceZAR: catItems.length > 0 ? catItems[0].priceZAR : null,
        sampleItems: catItems.slice(0, 2),
      };
    }
    return map;
  }, [items]);

  const handleBrowseCategory = (cat: 'all' | ElectricalCategory) => {
    onSelectCategory(cat);
    const el = document.getElementById('find-items');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section id="stocked-items" className="py-12 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-amber-700 mb-1.5">
              Electrical Items We Stock · 8 Core Trade Departments
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
              Browse Stocked South African Electrical Equipment
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
              Select any department below to inspect live branch stock or add your own SKUs, specs, and ZAR trade pricing directly into that category.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onAddItemInCategory('mcb-breakers')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Your Own Item</span>
            </button>
            <button
              type="button"
              onClick={() => handleBrowseCategory('all')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-300 bg-slate-50 text-slate-900 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <span>View Live Stock ({items.length} SKUs)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {STOCKED_DEPARTMENT_LIST.map((dept) => {
            const stats = statsByCategory[dept.id];
            const isSelected = activeCategory === dept.id;
            const title = CATEGORY_LABELS[dept.id];

            return (
              <article
                key={dept.id}
                className={`rounded-lg border p-5 flex flex-col justify-between transition-all duration-150 ${
                  isSelected
                    ? 'border-amber-600 bg-amber-50/40 ring-1 ring-amber-600'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-md border border-slate-200 bg-white flex items-center justify-center shrink-0">
                        <CategoryIcon category={dept.id} />
                      </div>
                      <div>
                        <div className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
                          DEPT {dept.code}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 tracking-tight leading-snug">
                          {title}
                        </h3>
                      </div>
                    </div>

                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-1" />
                    )}
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-700">
                    {dept.specSummary}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {dept.keyLines}
                  </p>

                  {stats.sampleItems.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-200/80 space-y-1.5">
                      {stats.sampleItems.map((sample) => (
                        <div
                          key={sample.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-slate-700 truncate font-medium">
                            {sample.name}
                          </span>
                          <span className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                            {formatZAR(sample.priceZAR)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-200 flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-600 font-mono tabular-nums">
                    {stats.skuCount === 0 ? (
                      <span className="text-slate-500">No live items yet</span>
                    ) : (
                      <>
                        <span>{stats.skuCount} SKUs</span>
                        <span aria-hidden="true"> · </span>
                        <span className="text-emerald-700 font-semibold">
                          {stats.totalUnits} units
                        </span>
                        {stats.minPriceZAR !== null && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-slate-900">
                              From {formatZAR(stats.minPriceZAR)}
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddItemInCategory(dept.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-amber-600 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Item</span>
                    </button>
                    {stats.skuCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleBrowseCategory(dept.id)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-amber-600 text-white hover:bg-amber-700'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        <span>Browse</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
