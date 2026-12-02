import React, { useState } from 'react';
import { CATEGORY_IMAGES } from '../data/saCatalog';
import { CATEGORY_LABELS, ElectricalCategory } from '../types/electrical';

interface ProductVisualProps {
  category: ElectricalCategory;
  name: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({ category, name }) => {
  const imageUrl = CATEGORY_IMAGES[category];
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-200">
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center p-5 text-slate-600">
      <div className="w-full h-full border border-dashed border-slate-300 rounded-md bg-white/70 flex flex-col items-center justify-center gap-2.5 p-4">
        {category === 'db-boards' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="8" y="6" width="64" height="44" rx="2" />
            <line x1="16" y1="16" x2="64" y2="16" />
            <rect x="18" y="22" width="10" height="18" rx="1" />
            <rect x="31" y="22" width="10" height="18" rx="1" />
            <rect x="44" y="22" width="10" height="18" rx="1" />
            <rect x="57" y="22" width="7" height="18" rx="1" stroke="#d97706" />
          </svg>
        )}
        {category === 'lighting' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="14" y="10" width="52" height="22" rx="2" />
            <line x1="22" y1="16" x2="58" y2="16" stroke="#d97706" />
            <line x1="22" y1="22" x2="58" y2="22" stroke="#d97706" />
            <line x1="24" y1="38" x2="20" y2="48" />
            <line x1="40" y1="38" x2="40" y2="50" />
            <line x1="56" y1="38" x2="60" y2="48" />
          </svg>
        )}
        {category === 'conduit-accessories' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M10 18 H52 A10 10 0 0 1 62 28 V48" />
            <path d="M10 26 H48 A4 4 0 0 1 52 30 V48" />
            <rect x="20" y="14" width="10" height="16" rx="1" stroke="#d97706" />
          </svg>
        )}
        {category === 'tools-testing' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="24" y="16" width="32" height="34" rx="3" />
            <rect x="30" y="22" width="20" height="12" rx="1" stroke="#d97706" />
            <path d="M32 16 C32 6, 48 6, 48 16" />
            <circle cx="40" cy="42" r="4" />
          </svg>
        )}
        {category === 'mcb-breakers' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="26" y="8" width="28" height="40" rx="2" />
            <line x1="26" y1="18" x2="54" y2="18" />
            <line x1="26" y1="38" x2="54" y2="38" />
            <rect x="33" y="23" width="14" height="10" rx="1" stroke="#d97706" />
            <circle cx="40" cy="13" r="1.5" />
            <circle cx="40" cy="43" r="1.5" />
          </svg>
        )}
        {category === 'mccb-breakers' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="16" y="7" width="48" height="42" rx="2" />
            <line x1="32" y1="7" x2="32" y2="49" />
            <line x1="48" y1="7" x2="48" y2="49" />
            <rect x="28" y="21" width="24" height="12" rx="1" fill="white" stroke="#d97706" />
            <line x1="24" y1="13" x2="24" y2="16" />
            <line x1="40" y1="13" x2="40" y2="16" />
            <line x1="56" y1="13" x2="56" y2="16" />
          </svg>
        )}
        {category === 'vsd-drives' && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="20" y="6" width="40" height="44" rx="2" />
            <rect x="27" y="12" width="26" height="11" rx="1" stroke="#d97706" />
            <circle cx="40" cy="34" r="6" />
            <circle cx="30" cy="34" r="1.5" />
            <circle cx="50" cy="34" r="1.5" />
            <line x1="26" y1="45" x2="54" y2="45" />
          </svg>
        )}
        {(category === 'cables-wiring' ||
          category === 'switchgear-breakers') && (
          <svg viewBox="0 0 80 56" className="w-16 h-12 text-slate-700" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="40" cy="28" r="16" />
            <path d="M42 18 L34 29 H41 L38 38 L46 27 H39 Z" stroke="#d97706" />
          </svg>
        )}
        <span className="text-xs font-medium text-slate-500 tracking-tight">
          {CATEGORY_LABELS[category]}
        </span>
      </div>
    </div>
  );
};
