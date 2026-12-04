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
    subtitle: 'NASA Electrical — Durban, KwaZulu-Natal',
    sections: [
      {
        heading: 'Direct Supply From NASA Electrical (Durban)',
        body: 'NasaElectricalSA.com is the official online electrical store for NASA Electrical in Durban, serving electrical contractors, facilities teams, and homeowners across KwaZulu-Natal and South Africa.',
      },
      {
        heading: 'Transparent ZAR Pricing & Dispatch',
        body: 'Every item displays transparent ZAR trade pricing excluding 15% VAT (with 15% VAT calculated and added at cart checkout), with clear Durban local delivery and collection options.',
      },
      {
        heading: 'SABS & SANS 10142-1 Standards',
        body: 'We supply SABS-approved House Wire and Surfix cables suitable for Certificate of Compliance (CoC) electrical installations.',
      },
    ],
  },
  delivery: {
    title: 'Delivery & Trade Counter Collection Policy',
    subtitle: 'Durban dispatch & trade counter collection from NASA Electrical',
    sections: [
      {
        heading: 'Same-Day Durban Area Delivery',
        body: 'Orders placed and paid online before 14:00 SAST within our Durban local delivery zone (50 km) qualify for same-day dispatch. Orders placed after 14:00 SAST or on Saturday mornings are scheduled for the next business morning.',
      },
      {
        heading: 'Free Delivery Threshold',
        body: 'NASA Electrical offers free local Durban delivery once your order subtotal meets R 2,500.00 excl. VAT. Orders below threshold carry a flat R 110.00 excl. VAT local delivery fee shown before checkout.',
      },
      {
        heading: 'Trade Counter Collection',
        body: 'Choose Trade Counter Pickup at checkout with zero delivery fee. Paid orders are staged at the NASA Electrical Durban trade counter for collection during trading hours.',
      },
    ],
  },
  returns: {
    title: 'Returns & SABS Manufacturer Warranty',
    subtitle: 'Consumer Protection Act (CPA) compliance & trade replacements',
    sections: [
      {
        heading: '7-Day Unused Standard Returns',
        body: 'Unopened, uncut sealed 100m cable rolls may be returned to NASA Electrical in Durban within 7 days of delivery with your NasaElectricalSA.com order reference.',
      },
      {
        heading: 'Cut Cable & Custom Lengths',
        body: 'Per-metre or custom-cut cable orders cannot be returned unless a manufacturing defect or incorrect gauge was supplied.',
      },
      {
        heading: 'Manufacturer Warranties',
        body: 'All supplied cable rolls—including NASA Cables With SABS Approval—carry official South African SABS compliance and distributor warranties against manufacturing defects.',
      },
    ],
  },
  privacy: {
    title: 'Privacy & POPIA Compliance Notice',
    subtitle: 'Protection of Personal Information Act (South Africa)',
    sections: [
      {
        heading: 'Data We Collect',
        body: 'NasaElectricalSA.com collects only the details required to authenticate your account, calculate delivery fees, authorize payments, and coordinate dispatch from NASA Electrical (name, verified email, phone number, and delivery address).',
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
        body: 'All listed product prices and delivery fees on NasaElectricalSA.com are quoted in South African Rand (ZAR) excluding 15% Value Added Tax. The 15% VAT is added at the end of your shopping cart when your order total is calculated.',
      },
      {
        heading: 'Order Confirmation & Payment Methods',
        body: 'Online Card and Instant EFT payments authorize immediately for dispatch preparation. Trade EFT Invoice orders hold your order while awaiting proof of payment prior to vehicle dispatch.',
      },
      {
        heading: 'Electrical Installation Safety',
        body: 'Fixed mains wiring and electrical cable installations must be installed and tested by a Department of Employment and Labour registered electrician in accordance with SANS 10142-1.',
      },
    ],
  },
};

export const PolicyModal: React.FC<PolicyModalProps> = ({ topic, onClose }) => {
  if (!topic) return null;
  const content = POLICY_CONTENT[topic];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-blue-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
    >
      <div className="w-full max-w-2xl bg-white rounded-lg border border-blue-200 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-blue-200 flex items-start justify-between gap-4 bg-blue-50/70">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>NasaElectricalSA.com Official Policy</span>
            </div>
            <h2 className="text-lg font-bold text-blue-950 mt-1">{content.title}</h2>
            <p className="text-xs text-slate-600 mt-0.5">{content.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="p-1.5 text-blue-700 hover:text-blue-950 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {content.sections.map((sec) => (
            <div key={sec.heading}>
              <h3 className="text-sm font-semibold text-blue-950">{sec.heading}</h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{sec.body}</p>
            </div>
          ))}
        </div>

        <div className="px-6 py-3.5 border-t border-blue-100 bg-blue-50/50 flex items-center justify-between text-xs text-slate-600">
          <span>National Trade Desk: orders@nasaelectricalsa.com</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-medium bg-blue-900 text-white rounded-md hover:bg-blue-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
