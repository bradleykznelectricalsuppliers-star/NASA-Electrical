import React from 'react';
import { ArrowRight, Building2, CheckCircle2, PhoneCall, ShieldCheck, Truck } from 'lucide-react';
import { InventoryItemRecord, SupplierRecord } from '../types/electrical';

interface AboutSectionProps {
  suppliers: SupplierRecord[];
  items: InventoryItemRecord[];
}

export const AboutSection: React.FC<AboutSectionProps> = ({ suppliers, items }) => {
  const stockedSkuCount = items.filter((i) => i.stockQty > 0).length;
  const provinces = Array.from(new Set(suppliers.map((s) => s.province)));

  return (
    <section id="about-us" className="py-12 border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-8">
          <p className="text-xs font-medium text-amber-700 mb-1.5">
            About NasaElectricalSA.com · Official South African Electrical Store
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
            Built for South African Electricians, Contractors &amp; Facilities Teams
          </h2>
          <p className="mt-2 text-sm text-slate-600 max-w-3xl leading-relaxed">
            NasaElectricalSA.com connects South African trade professionals and property owners directly to regional electrical wholesale branches with live shelf quantities, transparent ZAR pricing inclusive of 15% VAT, and dependable local delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                Reliable Electrical Supply Without Counter Queues or Backorder Surprises
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Whether you are wiring a residential Certificate of Compliance (CoC) distribution board, commissioning a 3-phase industrial VSD motor control panel, or upgrading commercial LED lighting and switchgear, delays on site cost real money.
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Our platform unifies stock across trusted South African electrical depots in Johannesburg, Pretoria, Durban, Pinetown, Cape Town, Gqeberha, and Bloemfontein—so you can confirm stock, pay securely online in ZAR, and schedule same-day bakkie dispatch or trade counter collection.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="border border-slate-200 rounded-lg p-4 bg-white">
                <ShieldCheck className="w-5 h-5 text-amber-700 mb-2.5" />
                <h4 className="text-sm font-semibold text-slate-900">SABS &amp; SANS Certified</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Genuine Aberdare, CBI-electric, Schneider Electric, WEG, Legrand, Fluke, and Veti stock built for SANS 10142-1 compliance.
                </p>
              </div>

              <div className="border border-slate-200 rounded-lg p-4 bg-white">
                <Truck className="w-5 h-5 text-amber-700 mb-2.5" />
                <h4 className="text-sm font-semibold text-slate-900">Same-Day Local Dispatch</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Branch-direct site delivery within regional zones—with automatic free delivery thresholds—or 20-minute counter pickup.
                </p>
              </div>

              <div className="border border-slate-200 rounded-lg p-4 bg-white">
                <Building2 className="w-5 h-5 text-amber-700 mb-2.5" />
                <h4 className="text-sm font-semibold text-slate-900">8 Core Trade Departments</h4>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  From MCB &amp; MCCB breakers, DB&apos;s, and armoured cables to LED lights, electrical accessories, switchgear, and VSD drives.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 text-white rounded-lg p-6 border border-slate-800 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-medium text-amber-400">
                Network Snapshot · South Africa
              </div>
              <h3 className="text-xl font-bold mt-1.5 tracking-tight">
                Live Supply Footprint
              </h3>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="p-3.5 rounded-md bg-slate-800/80 border border-slate-700">
                  <div className="text-xs text-slate-400">Stocked SKUs</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
                    {stockedSkuCount}
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-slate-800/80 border border-slate-700">
                  <div className="text-xs text-slate-400">Wholesale Branches</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
                    {suppliers.length}
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-slate-800/80 border border-slate-700">
                  <div className="text-xs text-slate-400">SA Provinces</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-400">
                    {provinces.length}
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-slate-800/80 border border-slate-700">
                  <div className="text-xs text-slate-400">Currency &amp; Tax</div>
                  <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-white">
                    ZAR + VAT
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Gauteng, KwaZulu-Natal, Western Cape, Eastern Cape &amp; Free State</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Online Card, Instant EFT &amp; Trade EFT Invoice checkout</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Managed locally by Branch Manager Bradley (0765788123)</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-3">
              <a
                href="#stocked-items"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-colors whitespace-nowrap"
              >
                <span>Explore Items We Stock</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-800 text-slate-100 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
                <span>Contact Branch Manager</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
