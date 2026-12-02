import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

export type PolicyTopic = 'about' | 'delivery' | 'returns' | 'privacy' | 'terms';

interface PolicyModalProps {
  topic: PolicyTopic | null;
  onClose: () => void;
}

const POLICY_CONTENT: Record<
  PolicyTopic,
  {
    title: string;
    subtitle: string;
    sections: Array<{ heading: string; body: string }>;
  }
> = {
  about: {
    title: 'About NasaElectricalSA.com',
    subtitle: 'South Africa Online Electrical Store & Wholesale Supply Network',
    sections: [
      {
        heading: 'Nationwide Real-Time Wholesale Access',
        body: 'NasaElectricalSA.com connects South African electrical contractors, facilities teams, and homeowners directly to regional electrical wholesalers across Johannesburg, Pretoria, Durban, Pinetown, Cape Town, Gqeberha, and Bloemfontein.',
      },
      {
        heading: 'Live Branch Stock & Closest Delivery',
        body: 'Every item displays verified stock quantities, ZAR trade pricing inclusive of 15% VAT, and exact driving distance from your site address so you get parts delivered faster at competitive local rates.',
      },
      {
        heading: 'SABS & SANS 10142-1 Standards',
        body: 'We prioritize SABS-approved cables, MCB and MCCB breakers, earth leakage protection, distribution boards, LED lighting, and VSD drives suitable for Certificate of Compliance (CoC) installations.',
      },
    ],
  },
  delivery: {
    title: 'Delivery & Trade Counter Collection Policy',
    subtitle: 'Local bakkie dispatch & 20-minute click-and-collect across South Africa',
    sections: [
      {
        heading: 'Same-Day Local Area Delivery',
        body: 'Orders placed and paid online before 14:00 SAST within a branch’s active delivery radius (typically 35 km – 55 km) qualify for same-day local dispatch. Orders placed after 14:00 SAST or on Saturday mornings are scheduled for the next business morning.',
      },
      {
        heading: 'Free Delivery Thresholds',
        body: 'Each stocking branch offers free local delivery once your branch subtotal meets its threshold (ranging from R 2,200 to R 4,000 incl. VAT). Orders below threshold carry a transparent flat local delivery fee shown before checkout.',
      },
      {
        heading: 'Trade Counter Collection',
        body: 'Choose Trade Counter Pickup at checkout to reserve live stock immediately with zero delivery fee. Branches stage paid orders at the trade counter for collection within 20 minutes during trading hours.',
      },
    ],
  },
  returns: {
    title: 'Returns & SABS Manufacturer Warranty',
    subtitle: 'Consumer Protection Act (CPA) compliance & trade replacements',
    sections: [
      {
        heading: '7-Day Unused Standard Returns',
        body: 'Unopened, uninstalled switchgear, breakers, DB boards, tools, and uncut sealed cable drums may be returned to the supplying branch within 7 days of delivery with your NasaElectricalSA.com order reference.',
      },
      {
        heading: 'Cut Cable & Custom Lengths',
        body: 'Per-metre armoured SWA or custom-cut cable orders cannot be returned unless a manufacturing defect or incorrect gauge was supplied.',
      },
      {
        heading: 'Manufacturer Warranties',
        body: 'All supplied brands—including Aberdare, CBI-electric, Schneider Electric, WEG, Legrand, Fluke, and Eurolux—carry official South African distributor warranties against manufacturing defects.',
      },
    ],
  },
  privacy: {
    title: 'Privacy & POPIA Compliance Notice',
    subtitle: 'Protection of Personal Information Act (South Africa)',
    sections: [
      {
        heading: 'Data We Collect',
        body: 'NasaElectricalSA.com collects only the details required to authenticate your account, calculate branch delivery distance, authorize payments, and coordinate local dispatch (name, verified email, phone number, and delivery coordinates).',
      },
      {
        heading: 'Tokenized Online Payment Security',
        body: 'Card numbers and CVV codes are never stored in our database or logged on our servers. Payment authorization uses verified session tokens and stores only non-sensitive payment method status and transaction references (NASA-PAY-*).',
      },
      {
        heading: 'Your Rights Under POPIA',
        body: 'You may update your delivery preferences, delete your published reviews at any time, or contact orders@nasaelectricalsa.com to request account data removal.',
      },
    ],
  },
  terms: {
    title: 'Terms of Trade & Online Sale',
    subtitle: 'Governing purchases on NasaElectricalSA.com (Republic of South Africa)',
    sections: [
      {
        heading: 'ZAR Pricing & VAT',
        body: 'All product prices and delivery fees on NasaElectricalSA.com are quoted in South African Rand (ZAR) inclusive of 15% Value Added Tax unless explicitly stated otherwise.',
      },
      {
        heading: 'Stock Reservation & Payment Methods',
        body: 'Online Card and Instant EFT payments authorize immediately and lock warehouse inventory. Trade EFT Invoice orders reserve stock while awaiting proof of payment prior to vehicle dispatch.',
      },
      {
        heading: 'Electrical Installation Safety',
        body: 'Fixed mains wiring, DB boards, earth leakage units, switchgear, and industrial VSD drives must be installed and tested by a Department of Employment and Labour registered electrician in accordance with SANS 10142-1.',
      },
    ],
  },
};

export const PolicyModal: React.FC<PolicyModalProps> = ({ topic, onClose }) => {
  if (!topic) return null;
  const content = POLICY_CONTENT[topic];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
    >
      <div className="w-full max-w-2xl bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>NasaElectricalSA.com Official Policy</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">{content.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{content.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {content.sections.map((sec) => (
            <div key={sec.heading}>
              <h3 className="text-sm font-semibold text-slate-900">{sec.heading}</h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{sec.body}</p>
            </div>
          ))}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>National Trade Desk: orders@nasaelectricalsa.com</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
