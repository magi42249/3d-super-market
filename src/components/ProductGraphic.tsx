import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { Product } from '../types/store';

interface ProductMediaProps {
  product: Product;
  className?: string;
}

/** Displays product department editorial photo with resilient packaging SVG fallback */
export const ProductMedia: React.FC<ProductMediaProps> = ({ product, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (product.imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#ECEEEB] ${className}`}>
        <img
          src={product.imageUrl}
          alt={`${product.name} by ${product.brand}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#ECEEEB] p-6 ${className}`}
    >
      <div
        className="flex h-28 w-24 flex-col items-center justify-between rounded-lg p-3 shadow-md"
        style={{ backgroundColor: product.primaryColor, color: product.textColor }}
      >
        <Package className="h-5 w-5 opacity-60" />
        <span className="text-center text-[10px] font-bold leading-tight">
          {product.brand}
        </span>
        <div
          className="h-2 w-full rounded-sm"
          style={{ backgroundColor: product.accentColor }}
        />
      </div>
    </div>
  );
};
