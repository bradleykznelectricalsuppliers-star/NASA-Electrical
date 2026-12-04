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
      <div className="aspect-[4/3] w-full bg-blue-50/50 overflow-hidden border-b border-blue-100">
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
    <div className="aspect-[4/3] w-full bg-blue-50/60 border-b border-blue-100 flex flex-col items-center justify-center p-5 text-blue-900">
      <div className="w-full h-full border border-dashed border-blue-200 rounded-md bg-white flex flex-col items-center justify-center gap-2.5 p-4">
        <svg viewBox="0 0 80 56" className="w-16 h-12 text-blue-950" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="40" cy="28" r="16" />
          <circle cx="40" cy="28" r="9" />
          <circle cx="37" cy="26" r="1.5" stroke="#2563eb" />
          <circle cx="43" cy="26" r="1.5" stroke="#2563eb" />
          <circle cx="40" cy="32" r="1.5" stroke="#2563eb" />
        </svg>
        <span className="text-xs font-medium text-blue-800 tracking-tight">
          {CATEGORY_LABELS[category]}
        </span>
      </div>
    </div>
  );
};
