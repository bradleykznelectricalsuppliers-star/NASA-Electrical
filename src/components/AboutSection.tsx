import React from 'react';
import { ArrowRight, Building2, CheckCircle2, PhoneCall, ShieldCheck, Truck } from 'lucide-react';
import { HERO_WAREHOUSE_IMAGE } from '../data/saCatalog';
import { InventoryItemRecord, SupplierRecord } from '../types/electrical';

interface AboutSectionProps {
  suppliers: SupplierRecord[];
  items: InventoryItemRecord[];
  onBrowseCables: () => void;
  onContact: () => void;
}

export const AboutSection: React.FC<AboutSectionProps> = ({
  items,
  onBrowseCables,
  onContact,
}) => {
  return (
    <section id="about-us" className="bg-white">
      {/* Opening About Us Hero Split */}
      <div className="border-b border-blue-100">
        <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between gap-6">
              <div>
                <p className="text-xs font-semibold text-blue-700 mb-3">
                  About Us · NasaElectricalSA.com · NASA Electrical (Durban, KwaZulu-Natal)
                </p>
                <h1
                  className="font-display font-bold text-blue-950 tracking-tight leading-[1.08] text-balance max-w-2xl"
                  style={{ fontSize: 'clamp(2.25rem, 3.6vw, 3.35rem)' }}
                >
                  Durban&apos;s direct electrical supplier for SABS-approved cables.
                </h1>
                <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl">
                  NasaElectricalSA.com is the official online storefront of NASA Electrical in Durban, KwaZulu-Natal. Built for South African electricians, contractors, and facilities teams, we supply genuine 100m House Wire and Surfix cable rolls from NASA Cables With SABS Approval—with transparent ZAR pricing excluding 15% VAT (added at cart checkout).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBrowseCables}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Browse Cables</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onContact}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-white text-blue-900 border border-blue-200 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <PhoneCall className="w-4 h-4 text-blue-600" />
                  <span>Contact Branch Manager</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-72 lg:h-full min-h-[320px] rounded-lg overflow-hidden border border-blue-200 bg-blue-50">
                <img
                  src={HERO_WAREHOUSE_IMAGE}
                  alt="NASA Electrical Durban wholesale trade counter and copper cable racking"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-blue-950/85 via-blue-950/25 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                  <p className="text-xs font-medium text-sky-300">
                    NASA Electrical · Durban, KwaZulu-Natal
                  </p>
                  <p className="text-sm font-medium text-white/95 mt-1">
                    Main electrical supply depot serving Durban, KwaZulu-Natal, and nationwide cable orders.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Full-Width KPI Strip */}
          <div className="mt-8 pt-6 border-t border-blue-100 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-xs text-slate-500">Main Supplier</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-950">
                NASA Electrical
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Main Hub</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-950">
                Durban, KZN
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Cable Products</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-700">
                {items.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Pricing &amp; Tax</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-950">
                Excl. 15% VAT
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Company Overview & Trade Commitments */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold text-blue-700 mb-1.5">
            Who We Are · SANS 10142-1 Supply Partner
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-blue-950 tracking-tight">
            Built for South African Electricians, Contractors &amp; Facilities Teams
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-6 space-y-6">
              <div>
                <h3 className="text-lg font-bold text-blue-950 tracking-tight">
                  About Us
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Founded in 2023 by NASA Trading, NASA Electrical is a proudly independent, Durban-based electrical supplier serving companies, distributors, and contractors across KwaZulu-Natal. What began as a focused supplier of small- to medium-scale components has rapidly grown into a trusted source for high-end electrical equipment. From cables, switchgear, and breakers to accessories and hard-to-find spares, we stock the essential hardware that keeps your projects powered and moving.
                </p>
              </div>

              <div className="pt-5 border-t border-blue-200/80">
                <h3 className="text-lg font-bold text-blue-950 tracking-tight">
                  Our Vision
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Our mission is simple: to help every client secure the best prices and tailored deals to meet their exact project requirements. At NASA Electrical, we believe great business is built on strong relationships—treating every customer and partner as part of our growing business family.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="border border-blue-200 rounded-lg p-4 bg-white">
                <ShieldCheck className="w-5 h-5 text-blue-600 mb-2.5" />
                <h4 className="text-sm font-semibold text-blue-950">SABS &amp; SANS Certified</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Genuine NASA Cables With SABS Approval manufactured for full SANS 10142-1 wiring compliance.
                </p>
              </div>

              <div className="border border-blue-200 rounded-lg p-4 bg-white">
                <Truck className="w-5 h-5 text-blue-600 mb-2.5" />
                <h4 className="text-sm font-semibold text-blue-950">Durban Dispatch &amp; Pickup</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Direct local delivery from our Durban depot—with automatic free delivery over R 2,500—or quick trade counter collection.
                </p>
              </div>

              <div className="border border-blue-200 rounded-lg p-4 bg-white">
                <Building2 className="w-5 h-5 text-blue-600 mb-2.5" />
                <h4 className="text-sm font-semibold text-blue-950">SABS 100m Cable Rolls</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Focused exclusively on 1mm–6mm House Wire and 1.5mm–2.5mm Surfix 100m cable rolls from NASA Cables With SABS Approval.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-blue-900 text-white rounded-lg p-6 border border-blue-800 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-medium text-sky-300">
                Main Supplier · Durban, KwaZulu-Natal
              </div>
              <h3 className="text-xl font-bold mt-1.5 tracking-tight">
                NASA Electrical — Durban
              </h3>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="p-3.5 rounded-md bg-blue-800/80 border border-blue-700">
                  <div className="text-xs text-blue-200">Main Supplier</div>
                  <div className="mt-1 font-mono tabular-nums text-lg font-bold text-white">
                    NASA Electrical
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-blue-800/80 border border-blue-700">
                  <div className="text-xs text-blue-200">Main Hub</div>
                  <div className="mt-1 font-mono tabular-nums text-lg font-bold text-white">
                    Durban, KZN
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-blue-800/80 border border-blue-700">
                  <div className="text-xs text-blue-200">Category</div>
                  <div className="mt-1 font-mono tabular-nums text-lg font-bold text-sky-300">
                    Cables
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-blue-800/80 border border-blue-700">
                  <div className="text-xs text-blue-200">Currency &amp; Tax</div>
                  <div className="mt-1 font-mono tabular-nums text-lg font-bold text-white">
                    ZAR Excl. VAT
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2 text-xs text-blue-100">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>Main Durban, KwaZulu-Natal supply depot</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>Online Card, Instant EFT &amp; Trade EFT Invoice checkout</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>Managed locally by Branch Manager Bradley (0765788123)</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-blue-800 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onBrowseCables}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white text-blue-900 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap"
              >
                <span>Shop Cables</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onContact}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-800 text-white border border-blue-700 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5 text-sky-300" />
                <span>Contact Branch Manager</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
